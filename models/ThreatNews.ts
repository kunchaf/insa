import mongoose, { Schema, Document, Model } from "mongoose";

export interface IThreatNews extends Document {
  externalId: string;       // dedup key (CVE ID, article hash, etc.)
  source: "cisa" | "ai" | "virustotal";
  title: string;
  summary: string;          // AI-simplified, user-friendly explanation
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;         // e.g. "Ransomware", "Phishing", "Zero-Day"
  affectedSystems: string[];
  actionRequired: string;   // what the user should do
  originalUrl?: string;
  publishedAt: Date;
  notified: boolean;
  createdAt: Date;
}

const ThreatNewsSchema = new Schema<IThreatNews>(
  {
    externalId:      { type: String, required: true, unique: true },
    source:          { type: String, enum: ["cisa", "ai", "virustotal"], required: true },
    title:           { type: String, required: true },
    summary:         { type: String, required: true },
    severity:        { type: String, enum: ["critical", "high", "medium", "low", "info"], default: "medium" },
    category:        { type: String, default: "General" },
    affectedSystems: [{ type: String }],
    actionRequired:  { type: String, default: "" },
    originalUrl:     { type: String },
    publishedAt:     { type: Date, default: Date.now },
    notified:        { type: Boolean, default: false },
  },
  { timestamps: true }
);

ThreatNewsSchema.index({ publishedAt: -1 });
ThreatNewsSchema.index({ notified: 1 });

const ThreatNews: Model<IThreatNews> =
  mongoose.models.ThreatNews ||
  mongoose.model<IThreatNews>("ThreatNews", ThreatNewsSchema);

export default ThreatNews;
