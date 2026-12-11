const { evaluate } = require('../utils/conditions');
const WorkflowRun = require('../models/WorkflowRun');

function waitMs(config) { const unit = String(config.unit || 'seconds').toLowerCase(); return Number(config.duration || 0) * (unit.startsWith('h') ? 3600000 : unit.startsWith('m') ? 60000 : 1000); }
async function executeStep(run, workflow, step) {
 const data = run.inputData || {}; const config = step.config || {};
 if (step.type === 'WAIT') return { waitingUntil: new Date(Date.now() + Math.max(0, waitMs(config))), output: { duration: config.duration, unit: config.unit || 'seconds' } };
 if (step.type === 'BRANCH') return { output: { result: evaluate(config.condition || {}, data) } };
 if (step.type === 'RUN_TASK') { const action = config.action || 'record_action'; if (action === 'update_order_status' && data.order) data.order.status = config.value || 'processed'; data.actions = [...(data.actions || []), { action, value: config.value || null, at: new Date().toISOString() }]; await WorkflowRun.updateOne({ _id: run._id }, { $set: { inputData: data } }); return { output: { action, value: config.value || null } }; }
 if (step.type === 'SEND_MESSAGE') { const Message = require('../models/Message'); const key = `${run._id}:${step.id}`; await Message.updateOne({ workflowRunId: run._id, stepId: step.id }, { $setOnInsert: { workflowRunId: run._id, stepId: step.id, idempotencyKey: key, recipient: config.recipient || data.order?.email || 'customer', content: config.content || 'Workflow notification' } }, { upsert: true }); return { output: { idempotencyKey: key, delivered: 'simulated' } }; }
 throw new Error(`Unsupported step type: ${step.type}`);
}
async function processOne() {
 const Workflow = require('../models/Workflow'); const ExecutionLog = require('../models/ExecutionLog');
 const now = new Date(); const lockMs = Number(process.env.WORKER_LOCK_DURATION_MS || 30000);
 const run = await WorkflowRun.findOneAndUpdate({ $or: [{ status: 'PENDING', nextRunAt: { $lte: now } }, { status: 'WAITING', nextRunAt: { $lte: now } }, { status: 'RUNNING', lockUntil: { $lt: now } }] }, { $set: { status: 'RUNNING', lockUntil: new Date(now.getTime() + lockMs) }, $unset: { nextRunAt: 1 } }, { sort: { nextRunAt: 1, createdAt: 1 }, new: true });
 if (!run) return false;
 try {
  const workflow = await Workflow.findById(run.workflowId); if (!workflow) throw new Error('Workflow no longer exists');
  if (!run.startedAt) run.startedAt = new Date();
  const step = workflow.steps[run.currentStepIndex];
  if (!step) { await WorkflowRun.updateOne({ _id: run._id }, { $set: { status: 'COMPLETED', completedAt: new Date(), lockUntil: null, startedAt: run.startedAt } }); return true; }
  const result = await executeStep(run, workflow, step);
  await ExecutionLog.create({ workflowRunId: run._id, stepId: step.id, stepType: step.type, status: result.waitingUntil ? 'WAITING' : 'COMPLETED', output: result.output });
  let nextIndex = run.currentStepIndex + 1;
  if (step.type === 'BRANCH') { const destination = result.output.result ? step.config?.trueNextIndex : step.config?.falseNextIndex; if (destination === 'END') nextIndex = workflow.steps.length; else if (Number.isInteger(destination)) nextIndex = destination; }
  const done = nextIndex >= workflow.steps.length;
  const update = { currentStepIndex: nextIndex, lockUntil: null, startedAt: run.startedAt, lastError: '' };
  if (result.waitingUntil) { update.status = 'WAITING'; update.nextRunAt = result.waitingUntil; }
  else if (done) { update.status = 'COMPLETED'; update.completedAt = new Date(); }
  else { update.status = 'PENDING'; update.nextRunAt = new Date(); }
  await WorkflowRun.updateOne({ _id: run._id }, { $set: update }); return true;
 } catch (error) {
  const retries = run.retryCount + 1; const failed = retries >= 5;
  await ExecutionLog.create({ workflowRunId: run._id, stepId: run.currentStepIndex, stepType: 'ERROR', status: 'FAILED', error: error.message });
  await WorkflowRun.updateOne({ _id: run._id }, { $set: { status: failed ? 'FAILED' : 'PENDING', lockUntil: null, nextRunAt: new Date(Date.now() + Math.min(60000, 1000 * (2 ** retries))), retryCount: retries, lastError: error.message, ...(failed ? { completedAt: new Date() } : {}) } }); return true;
 }
}
function startWorker() { let active = 0; const concurrency = Math.max(1, Number(process.env.WORKER_CONCURRENCY || 5)); const poll = Math.max(100, Number(process.env.WORKER_POLL_INTERVAL_MS || 1000)); const timer = setInterval(() => { while (active < concurrency) { active++; processOne().catch(console.error).finally(() => { active--; }); } }, poll); timer.unref(); return () => clearInterval(timer); }
async function enqueue(workflow, inputData = {}) { return WorkflowRun.create({ workflowId: workflow._id, status: 'PENDING', currentStepIndex: 0, inputData, nextRunAt: new Date() }); }
module.exports = { processOne, startWorker, enqueue, executeStep };
