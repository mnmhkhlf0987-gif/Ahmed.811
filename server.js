const express = require("express");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const uploadDir = path.join(__dirname, "uploads");
const signedDir = path.join(__dirname, "signed");

fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(signedDir, { recursive: true });

app.use("/signed", express.static(signedDir));

const upload = multer({ dest: uploadDir });

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "Shadow Store Signing Server",
    zsignReady: fs.existsSync("/usr/local/bin/zsign")
  });
});

app.post("/sign", upload.fields([
  { name: "ipa", maxCount: 1 },
  { name: "p12", maxCount: 1 },
  { name: "mobileprovision", maxCount: 1 }
]), (req, res) => {
  try {
    const ipaFile = req.files?.ipa?.[0];
    const p12File = req.files?.p12?.[0];
    const provFile = req.files?.mobileprovision?.[0];
    const password = req.body?.password || "";

    if (!ipaFile || !p12File || !provFile) {
      return res.status(400).json({
        success: false,
        error: "يرجى رفع ملف IPA وملف الشهادة P12 وملف mobileprovision"
      });
    }

    const jobId = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const outputIpa = path.join(signedDir, `${jobId}-signed.ipa`);

    const args = [
      "-k", p12File.path,
      "-p", password,
      "-m", provFile.path,
      "-o", outputIpa,
      "-z", "9",
      ipaFile.path
    ];

    execFile("/usr/local/bin/zsign", args, (error, stdout, stderr) => {
      // تنظيف الملفات المؤقتة المدخلة
      [ipaFile.path, p12File.path, provFile.path].forEach((filePath) => {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      });

      if (error) {
        return res.status(500).json({
          success: false,
          error: "فشلت عملية التوقيع عبر zsign",
          details: stderr || error.message
        });
      }

      const baseUrl = `${req.protocol}://${req.get("host")}`;
      return res.json({
        success: true,
        downloadUrl: `${baseUrl}/signed/${path.basename(outputIpa)}`,
        output: stdout
      });
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: "حدث خطأ غير متوقع في السيرفر",
      details: err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Signing server running on port ${PORT}`);
});
