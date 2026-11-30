const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const AdmZip = require('adm-zip');
const plist = require('plist');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SIGNED_DIR = path.join(PUBLIC_DIR, 'signed');
const MANIFEST_DIR = path.join(PUBLIC_DIR, 'manifests');

[UPLOAD_DIR, SIGNED_DIR, MANIFEST_DIR].forEach((dir) => {
  fs.mkdirSync(dir, { recursive: true });
});

app.use('/files', express.static(PUBLIC_DIR, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.plist')) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    } else if (filePath.endsWith('.ipa')) {
      res.setHeader('Content-Type', 'application/octet-stream');
    }
  }
}));

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 500 * 1024 * 1024 } // 500MB max
});

function cleanupFiles(files) {
  for (const f of files) {
    if (f && fs.existsSync(f)) {
      fs.unlinkSync(f);
    }
  }
}

function extractIpaMetadata(ipaPath) {
  const zip = new AdmZip(ipaPath);
  const entries = zip.getEntries();
  const infoEntry = entries.find((e) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(e.entryName));
  if (!infoEntry) {
    throw new Error('لم يتم العثور على Info.plist داخل ملف IPA');
  }
  const rawBuffer = infoEntry.getData();
  let parsed;
  if (rawBuffer.slice(0, 6).toString('utf8') === 'bplist') {
    const bplistParser = require('bplist-parser');
    parsed = bplistParser.parseBuffer(rawBuffer)[0];
  } else {
    parsed = plist.parse(rawBuffer.toString('utf8'));
  }
  return {
    bundleId: parsed.CFBundleIdentifier || 'com.aldhil.app',
    bundleVersion: parsed.CFBundleShortVersionString || parsed.CFBundleVersion || '1.0',
    displayName: parsed.CFBundleDisplayName || parsed.CFBundleName || 'Signed App'
  };
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'Al-Dhil IPA Signer' });
});

app.post(
  '/api/sign',
  upload.fields([
    { name: 'ipa', maxCount: 1 },
    { name: 'p12', maxCount: 1 },
    { name: 'mobileprovision', maxCount: 1 }
  ]),
  (req, res) => {
    const ipaFile = req.files?.ipa?.[0];
    const p12File = req.files?.p12?.[0];
    const provFile = req.files?.mobileprovision?.[0];
    const password = req.body.password || '';
    const customAppName = (req.body.appName || '').trim();

    if (!ipaFile || !p12File || !provFile) {
      cleanupFiles([ipaFile?.path, p12File?.path, provFile?.path]);
      return res.status(400).json({ success: false, error: 'يرجى رفع ملفات IPA و P12 و mobileprovision كاملة.' });
    }

    const jobId = crypto.randomBytes(8).toString('hex');
    const signedIpaName = `${jobId}.ipa`;
    const signedIpaPath = path.join(SIGNED_DIR, signedIpaName);

    const zsignArgs = [
      '-k', p12File.path,
      '-p', password,
      '-m', provFile.path,
      '-o', signedIpaPath,
      '-z', '9'
    ];

    if (customAppName) {
      zsignArgs.push('-n', customAppName);
    }

    zsignArgs.push(ipaFile.path);

    execFile('zsign', zsignArgs, { timeout: 120000 }, (error, stdout, stderr) => {
      // حذف الشهادة وملف التعريف والملف الأصلي فوراً بعد التوقيع لحماية خصوصية الشهادة
      cleanupFiles([ipaFile.path, p12File.path, provFile.path]);

      if (error || !fs.existsSync(signedIpaPath)) {
        return res.status(500).json({
          success: false,
          error: 'فشل التوقيع عبر zsign. تأكد من صحة كلمة مرور الشهادة وتطابق ملف mobileprovision.',
          details: stderr || error?.message
        });
      }

      try {
        const meta = extractIpaMetadata(signedIpaPath);
        const finalName = customAppName || meta.displayName;

        const proto = req.headers['x-forwarded-proto'] || req.protocol;
        const host = req.headers['x-forwarded-host'] || req.get('host');
        const baseUrl = process.env.PUBLIC_BASE_URL || `${proto}://${host}`;

        const ipaUrl = `${baseUrl}/files/signed/${signedIpaName}`;
        const manifestPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>items</key>
  <array>
    <dict>
      <key>assets</key>
      <array>
        <dict>
          <key>kind</key>
          <string>software-package</string>
          <key>url</key>
          <string>${ipaUrl}</string>
        </dict>
      </array>
      <key>metadata</key>
      <dict>
        <key>bundle-identifier</key>
        <string>${meta.bundleId}</string>
        <key>bundle-version</key>
        <string>${meta.bundleVersion}</string>
        <key>kind</key>
        <string>software</string>
        <key>title</key>
        <string>${finalName}</string>
      </dict>
    </dict>
  </array>
</dict>
</plist>`;

        const manifestName = `${jobId}.plist`;
        fs.writeFileSync(path.join(MANIFEST_DIR, manifestName), manifestPlist, 'utf8');

        const manifestUrl = `${baseUrl}/files/manifests/${manifestName}`;
        const itmsUrl = `itms-services://?action=download-manifest&url=${encodeURIComponent(manifestUrl)}`;

        return res.json({
          success: true,
          appName: finalName,
          bundleId: meta.bundleId,
          version: meta.bundleVersion,
          ipaUrl,
          manifestUrl,
          itmsUrl
        });
      } catch (metaErr) {
        return res.status(500).json({
          success: false,
          error: 'تم توقيع الملف لكن تعذّر قراءة بيانات Info.plist',
          details: metaErr.message
        });
      }
    });
  }
);

app.listen(PORT, () => {
  console.log(`Al-Dhil IPA Signer running on port ${PORT}`);
});
