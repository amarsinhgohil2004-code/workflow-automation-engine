const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('../utils/conditions');
const { parseDescription } = require('../services/parser');
const { executeStep } = require('../services/engine');

test('branch conditions support comparisons', () => { assert.equal(evaluate({field:'order.amount',operator:'greater_than',value:500},{order:{amount:750}}),true); assert.equal(evaluate({field:'order.amount',operator:'less_or_equal',value:500},{order:{amount:500}}),true); });
test('parser creates new order, branch, wait and message steps', () => { const w=parseDescription('When a new order arrives, if its amount is over $500, wait 10 seconds, then send a follow-up message.'); assert.equal(w.trigger,'NEW_ORDER'); assert.deepEqual(w.steps.map(s=>s.type),['BRANCH','WAIT','SEND_MESSAGE']); assert.equal(w.steps[1].config.duration,10); });
test('parser gives a useful error for unsupported descriptions', () => { assert.throws(()=>parseDescription('Do some magic'),/could not identify/i); });
test('wait step yields a resume time without sleeping', async()=>{const result=await executeStep({inputData:{}},{},{id:'wait',type:'WAIT',config:{duration:2,unit:'minutes'}});assert.ok(result.waitingUntil.getTime()>Date.now()+119000);});
