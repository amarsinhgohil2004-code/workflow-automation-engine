const mongoose = require('mongoose');
module.exports = mongoose.model('ExecutionLog', new mongoose.Schema({ workflowRunId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkflowRun', required: true, index: true }, stepId: String, stepType: String, status: String, output: mongoose.Schema.Types.Mixed, error: String, executedAt: { type: Date, default: Date.now } }));
