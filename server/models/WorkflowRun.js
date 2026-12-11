const mongoose = require('mongoose');
const schema = new mongoose.Schema({ workflowId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true, index: true }, status: { type: String, enum: ['PENDING','RUNNING','WAITING','COMPLETED','FAILED'], default: 'PENDING', index: true }, currentStepIndex: { type: Number, default: 0 }, inputData: { type: mongoose.Schema.Types.Mixed, default: {} }, nextRunAt: { type: Date, default: Date.now, index: true }, lockUntil: { type: Date, default: null, index: true }, retryCount: { type: Number, default: 0 }, lastError: { type: String, default: '' }, startedAt: Date, completedAt: Date }, { timestamps: true });
schema.index({ status: 1, nextRunAt: 1, lockUntil: 1 });
module.exports = mongoose.model('WorkflowRun', schema);
