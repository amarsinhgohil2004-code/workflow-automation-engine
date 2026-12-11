const mongoose = require('mongoose');
const stepSchema = new mongoose.Schema({ id: { type: String, required: true }, type: { type: String, enum: ['RUN_TASK','WAIT','BRANCH','SEND_MESSAGE'], required: true }, config: { type: mongoose.Schema.Types.Mixed, default: {} } }, { _id: false });
const workflowSchema = new mongoose.Schema({ name: { type: String, required: true, trim: true }, description: { type: String, default: '' }, trigger: { type: String, enum: ['MANUAL','NEW_ORDER'], default: 'MANUAL' }, steps: { type: [stepSchema], default: [] }, isActive: { type: Boolean, default: true } }, { timestamps: true });
module.exports = mongoose.model('Workflow', workflowSchema);
