import { formatDate, statusClass } from './utils.js'

export function StatCard({ icon, tone, label, value, foot, className = '' }) { return <div className={`stat-card ${className}`.trim()}><div className={`stat-icon ${tone} tone-${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-foot"><span className={`tiny-dot ${tone}`}/>{foot}</div></div> }

export function ReportRow({ report, onClick }) { return <button className="recent-row" onClick={onClick}><span className="row-symbol">♡</span><span className="recent-main"><b>{report.title}</b><small>{formatDate(report.created_at)} · {report.category}</small></span><StatusBadge status={report.status}/><span className="row-chevron">›</span></button> }

export function StatusBadge({ status }) { return <span className={`status-badge ${statusClass(status)}`} data-status={status}><i/>{status}</span> }

export function Field({ label, children }) { return <label className="field"><span>{label}</span>{children}</label> }
