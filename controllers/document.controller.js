const  Document  = require("../models/documents");

/* ============================================
   Upload Document (not yet linked to project)
============================================ */
exports.uploadProjectDocument = async (req, res) => {
  try {
    const file = req.file; // ⭐ declare FIRST

    if (!file) {
      return res.status(400).json({ message: "No file uploaded" });
    }
console.log("HEADERS:", req.headers.authorization);
console.log("USER:", req.user);

    const document = await Document.create({
      name: file.originalname,
      fileUrl: `uploads/${file.filename}`,
      mimeType: file.mimetype,
      fileSize: file.size,
      uploadedBy: req.user.id,
    });

    res.status(201).json({
      success: true,
      data: document,
    });

  } catch (error) {
    console.error("❌ SEQUELIZE ERROR:", error);
    res.status(400).json({ message: error.message });
  }
};


/* ============================================
   Attach Document to Project (Drag & Drop)
============================================ */
exports.attachDocumentToProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { projectId } = req.body;

    const doc = await Document.findByPk(id);
    if (!doc) throw new Error("Document not found");

    doc.projectId = projectId;
    await doc.save();

    res.status(200).json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

/* ============================================
   Get All Documents of Project
============================================ */
exports.getProjectDocuments = async (req, res) => {
  try {
    const docs = await Document.findAll({
      where: { projectId: req.params.projectId },
      order: [["createdAt", "DESC"]],
    });

    res.status(200).json({ success: true, data: docs });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};
