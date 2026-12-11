const mongoose = require('mongoose');
const schema = new mongoose.Schema({ workflowRunId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowRun', required: true }, stepId: { type: String, required: true }, idempotencyKey: { type: String, required: true, unique: true }, recipient: { type: String, default: 'customer' }, content: { type: String, required: true }, createdAt: { type: Date, default: Date.now } });
schema.index({ workflowRunId: 1, stepId: 1 }, { unique: true });
module.exports = mongoose.model('Message', schema);
