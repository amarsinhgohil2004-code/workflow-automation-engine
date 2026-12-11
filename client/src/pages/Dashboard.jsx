import React, { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  CircleDashed,
  Workflow,
  ArrowUpRight,
  Plus,
  Clock3,
  Play,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getRuns, getWorkflows, triggerWorkflow } from "../services/api";
const time = (v) =>
  v
    ? new Date(v).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
export default function Dashboard() {
  const [data, setData] = useState({ runs: [], workflows: [] });
  const [error, setError] = useState("");
  const load = () =>
    Promise.all([getRuns(), getWorkflows()])
      .then(([runs, workflows]) => setData({ runs, workflows }))
      .catch(() =>
        setError(
          "Could not connect to the API. Start the backend and configure MongoDB.",
        ),
      );
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  const stats = [
    ["Total workflows", data.workflows.length, Workflow, "purple"],
    [
      "Active workflows",
      data.workflows.filter((w) => w.isActive).length,
      CheckCircle2,
      "green",
    ],
    [
      "Running executions",
      data.runs.filter((r) =>
        ["RUNNING", "WAITING", "PENDING"].includes(r.status),
      ).length,
      Activity,
      "blue",
    ],
    [
      "Completed executions",
      data.runs.filter((r) => r.status === "COMPLETED").length,
      CheckCircle2,
      "orange",
    ],
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE OVERVIEW</div>
          <h1>
            Good morning, Jordan <span>✦</span>
          </h1>
          <p>Here’s what’s happening with your workflows today.</p>
        </div>
        <Link className="button primary" to="/builder">
          <Plus size={16} /> Create workflow
        </Link>
      </div>
      {error && <div className="alert">{error}</div>}
      <div className="stats-grid">
        {stats.map(([label, value, Icon, color]) => (
          <div className="stat-card" key={label}>
            <div className={`stat-icon ${color}`}>
              <Icon size={19} />
            </div>
            <div className="stat-label">{label}</div>
            <div className="stat-value">
              {value}
              <span className="stat-change">live</span>
            </div>
          </div>
        ))}
      </div>
      <div className="content-grid">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Recent executions</h2>
              <p>Monitor your latest workflow runs</p>
            </div>
            <Link className="text-link" to="/runs">
              View all <ArrowRight size={15} />
            </Link>
          </div>
          {data.runs.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">
                <Activity />
              </div>
              <b>No executions yet</b>
              <p>Run a workflow to see activity here.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>WORKFLOW</th>
                    <th>STATUS</th>
                    <th>STARTED</th>
                    <th>RUN ID</th>
                  </tr>
                </thead>
                <tbody>
                  {data.runs.slice(0, 6).map((run) => (
                    <tr key={run._id}>
                      <td>
                        <b>{run.workflowId?.name || "Workflow"}</b>
                        <small>Step {run.currentStepIndex + 1}</small>
                      </td>
                      <td>
                        <span className={`status ${run.status.toLowerCase()}`}>
                          <i />
                          {run.status}
                        </span>
                      </td>
                      <td>{time(run.startedAt || run.createdAt)}</td>
                      <td className="mono">{run._id.slice(-8)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="panel quick-panel">
          <div className="panel-head">
            <div>
              <h2>Your workflows</h2>
              <p>Quick run or manage automations</p>
            </div>
            <Link className="icon-link" to="/workflows">
              <ArrowUpRight size={17} />
            </Link>
          </div>
          {!data.workflows.length ? (
            <div className="empty compact">
              <div className="empty-icon">
                <Workflow />
              </div>
              <b>Start with a workflow</b>
              <p>Automate your first task.</p>
              <Link className="text-link" to="/builder">
                Create one <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            data.workflows.slice(0, 5).map((w) => (
              <div className="quick-item" key={w._id}>
                <div className="flow-mini">
                  <Workflow size={17} />
                </div>
                <div className="quick-name">
                  <b>{w.name}</b>
                  <small>
                    {w.trigger === "NEW_ORDER" ? "New order" : "Manual trigger"}{" "}
                    · {w.steps.length} steps
                  </small>
                </div>
                <button
                  className="run-icon"
                  title="Run workflow"
                  onClick={() =>
                    triggerWorkflow(w._id, {})
                      .then(load)
                      .catch(() => setError("Could not start workflow."))
                  }
                >
                  <Play size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
      <div className="bottom-banner">
        <div className="banner-icon">
          <Clock3 size={21} />
        </div>
        <div>
          <b>Workflows run in the background</b>
          <p>Wait steps resume automatically, even after a server restart.</p>
        </div>
        <Link to="/workflows" className="banner-link">
          Explore workflows <ArrowRight size={15} />
        </Link>
      </div>
    </>
  );
}
