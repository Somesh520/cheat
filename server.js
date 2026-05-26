require("dotenv").config();
const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2;
const streamifier = require("streamifier");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.set("trust proxy", true);
app.use(express.json());

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, "public")));

mongoose.connect(process.env.MONGODB_URI);

const FileSchema = new mongoose.Schema({
  ip: String,
  filename: String,
  public_id: String,
  url: String,
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

const File = mongoose.model("File", FileSchema);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
});

// Upload file
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No file uploaded",
      });
    }

    const ip =
      req.headers["x-forwarded-for"]?.split(",")[0] ||
      req.socket.remoteAddress;

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: "uploads",
          resource_type: "auto",
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );

      streamifier.createReadStream(req.file.buffer).pipe(uploadStream);
    });

    const file = await File.create({
      ip,
      filename: req.file.originalname,
      public_id: result.public_id,
      url: result.secure_url,
    });

    res.json({
      success: true,
      file,
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});
app.get("/", (req, res) => {
  res.send("File Upload API");
});
// Get all uploaded files
app.get("/files", async (req, res) => {
  try {
    const files = await File.find().sort({
      uploadedAt: -1,
    });

    res.json({
      count: files.length,
      files,
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// All logs
app.get("/logs", async (req, res) => {
  try {
    const logs = await File.find().sort({
      uploadedAt: -1,
    });

    res.json({
      count: logs.length,
      logs,
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
}); 