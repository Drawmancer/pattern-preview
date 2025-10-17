const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.static('public'));

// Dosya yükle ve PNG'ye çevir
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Dosya yok' });
    }

    const metadata = await sharp(req.file.buffer).metadata();
    const pngBuffer = await sharp(req.file.buffer).png().toBuffer();
    const base64 = pngBuffer.toString('base64');

    res.json({
      success: true,
      data: base64,
      name: req.file.originalname,
      width: metadata.width,
      height: metadata.height,
      dpi: metadata.density || 96
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Sunucu çalışıyor: http://localhost:${PORT}`);
});