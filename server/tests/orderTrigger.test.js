const test = require('node:test');
const assert = require('node:assert/strict');
const Workflow = require('../models/Workflow');
const WorkflowRun = require('../models/WorkflowRun');
const router = require('../routes/api');

test('POST /api/triggers/order enqueues a run for each active new-order workflow', async () => {
  const originalFind = Workflow.find;
  const originalCreate = WorkflowRun.create;
  const workflows = [{ _id: 'workflow-1' }, { _id: 'workflow-2' }];
  const createdRuns = [];
  const order = { orderId: 'order-42', amount: 725, email: 'buyer@example.com' };

  Workflow.find = async filter => {
    assert.deepEqual(filter, { trigger: 'NEW_ORDER', isActive: true });
    return workflows;
  };
  WorkflowRun.create = async runData => {
    createdRuns.push(runData);
    return { _id: `run-${createdRuns.length}`, ...runData };
  };

  try {
    const route = router.stack.find(layer => layer.route?.path === '/triggers/order');
    assert.ok(route, 'order trigger route should be registered');
    const handler = route.route.stack[0].handle;
    const response = {
      statusCode: 200,
      body: undefined,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };

    await handler({ body: order }, response, error => { if (error) throw error; });

    assert.equal(response.statusCode, 202);
    assert.equal(response.body.runs.length, 2);
    assert.equal(createdRuns.length, 2);
    assert.deepEqual(createdRuns.map(run => run.workflowId), ['workflow-1', 'workflow-2']);
    for (const run of createdRuns) {
      assert.equal(run.status, 'PENDING');
      assert.equal(run.currentStepIndex, 0);
      assert.deepEqual(run.inputData, { order });
    }
  } finally {
    Workflow.find = originalFind;
    WorkflowRun.create = originalCreate;
  }
});
