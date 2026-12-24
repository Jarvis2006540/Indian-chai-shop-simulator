import React, { useEffect, useMemo, useState } from 'react';

export type Win10BuildingKind =
  | 'college'
  | 'it_office'
  | 'bank'
  | 'showroom'
  | 'police'
  | 'theatre'
  | 'rto';

export interface Win10PcContext {
  pcId: string;
  buildingName: string;
  labTitle: string;
  kind: Win10BuildingKind;
  roleTitle?: string;
}

interface Win10PcModalProps {
  open: boolean;
  pcContext: Win10PcContext | null;
  gameTimeLabel: string;
  playerCash: number;
  onClose: () => void;
}

type AppId = 'vscode' | 'explorer' | 'edge' | 'notepad' | 'calc';

interface VirtualFile {
  name: string;
  folder: 'Lab_Assignments' | 'Documents' | 'Downloads';
  lang?: 'python' | 'sql' | 'ts' | 'ps1' | 'txt';
  content: string;
}

function getPresetFiles(kind: Win10BuildingKind): VirtualFile[] {
  if (kind === 'college') {
    return [
      {
        name: 'dsa_quicksort.py',
        folder: 'Lab_Assignments',
        lang: 'python',
        content:
          '# CS204 Computer Lab - QuickSort Exercise\nnums = [42, 17, 9, 88, 23, 5]\ndef qsort(arr):\n    if len(arr) <= 1:\n        return arr\n    p = arr[0]\n    return qsort([x for x in arr[1:] if x <= p]) + [p] + qsort([x for x in arr[1:] if x > p])\n\nprint("Sorted Result:", qsort(nums))',
      },
      {
        name: 'college_dbms.sql',
        folder: 'Lab_Assignments',
        lang: 'sql',
        content:
          'SELECT roll_no, student_name, dept, cgpa\nFROM kovai_students\nWHERE dept IN ("BCA", "MCA", "B.Tech AI")\nORDER BY cgpa DESC\nLIMIT 5;',
      },
      {
        name: 'semester_timetable.txt',
        folder: 'Documents',
        lang: 'txt',
        content:
          'Morning Lab: 09:30 AM - 12:30 PM (Windows 10 Workstation Lab F2)\nAfternoon Lecture: 01:30 PM - 04:00 PM\nWi-Fi SSID: KovaiCampus_5G | Proxy: Auto',
      },
      {
        name: 'python_3_12_notes.txt',
        folder: 'Downloads',
        lang: 'txt',
        content: 'Exam Practical checklist: Python, SQL Joins, OS Scheduling, Networking.',
      },
    ];
  }
  if (kind === 'it_office') {
    return [
      {
        name: 'sprint_api.ts',
        folder: 'Lab_Assignments',
        lang: 'ts',
        content:
          '// Kovai Tech Park Microservice Build\nexport function computeRouteEta(distanceKm: number, avgKmh = 38): string {\n  const mins = Math.round((distanceKm / avgKmh) * 60);\n  return `ETA ${mins} mins via Grand Trunk Rd`;\n}\nconsole.log(computeRouteEta(6.4));',
      },
      {
        name: 'deploy_prod.ps1',
        folder: 'Lab_Assignments',
        lang: 'ps1',
        content:
          'Write-Host "Running Kovai Cloud CI/CD..."\nnpm run lint\nnpx tsx --test src/core/*.test.ts\nWrite-Host "Status: 100% Healthy (99.98% Uptime)"',
      },
      {
        name: 'sprint_backlog.txt',
        folder: 'Documents',
        lang: 'txt',
        content:
          'Sprint #14 Deliverables:\n- Zero-lag WebGL pipeline on Windows 10 PCs\n- Maruti Suzuki Showroom car trade-in module\n- Real-time GTFS Kovai bus tracker',
      },
    ];
  }
  if (kind === 'police') {
    return [
      {
        name: 'cctns_challan.ps1',
        folder: 'Lab_Assignments',
        lang: 'ps1',
        content:
          'Query-TN38-EChallan -District "Coimbatore South"\nActive Patrols: P0100, P0102, P0104, P0106\nEmergency 100 Dispatch: ONLINE',
      },
      {
        name: 'station_roster.txt',
        folder: 'Documents',
        lang: 'txt',
        content:
          'B-2 RS Puram Police Station\nDuty Constable · Station Writer · Cyber Inspector F2\nDial 100 / 108 Interconnect Active',
      },
    ];
  }
  return [
    {
      name: 'branch_ops.ts',
      folder: 'Lab_Assignments',
      lang: 'ts',
      content:
        'const branchStatus = { terminal: "Win10-Pro-x64", network: "KovaiFiber_5G", sync: "LIVE" };\nconsole.log(branchStatus);',
    },
    {
      name: 'daily_checklist.txt',
      folder: 'Documents',
      lang: 'txt',
      content:
        '1. Boot Windows 10 Terminal\n2. Verify customer counter & ledger sync\n3. Check Kovai Nagar telemetry',
    },
  ];
}

function simulateRunCode(code: string, fileName: string, kind: Win10BuildingKind): string[] {
  const lower = code.toLowerCase();
  if (lower.includes('qsort') || fileName.endsWith('.py')) {
    return [
      `PS C:\\Users\\${kind}> python ${fileName}`,
      'Sorted Result: [5, 9, 17, 23, 42, 88]',
      'Process finished with exit code 0 (0.04s)',
    ];
  }
  if (fileName.endsWith('.sql') || lower.includes('select ')) {
    return [
      `sqlite3 kovai.db < ${fileName}`,
      '101 | Kavya S.     | B.Tech AI | 9.42',
      '102 | Aravind K.   | MCA       | 9.18',
      '103 | Praveen R.   | BCA       | 8.95',
      '3 rows returned in 12 ms.',
    ];
  }
  if (fileName.endsWith('.ts') || lower.includes('console.log')) {
    return [
      `PS C:\\Users\\${kind}> npx tsx ${fileName}`,
      kind === 'it_office'
        ? 'ETA 10 mins via Grand Trunk Rd'
        : "{ terminal: 'Win10-Pro-x64', network: 'KovaiFiber_5G', sync: 'LIVE' }",
      'Done cleanly.',
    ];
  }
  return [
    `PS C:\\Users\\${kind}> .\\${fileName}`,
    'Checking services on localhost (Windows 10 Build 19045)...',
    'All checks passed [OK].',
  ];
}

export const Win10PcModal: React.FC<Win10PcModalProps> = ({
  open,
  pcContext,
  gameTimeLabel,
  playerCash,
  onClose,
}) => {
  const [activeApp, setActiveApp] = useState<AppId>('vscode');
  const [startOpen, setStartOpen] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<VirtualFile['folder']>('Lab_Assignments');
  const [selectedFileIdx, setSelectedFileIdx] = useState(0);
  const [codeDraft, setCodeDraft] = useState('');
  const [cmdInput, setCmdInput] = useState('');
  const [termLines, setTermLines] = useState<string[]>([
    'Microsoft Windows [Version 10.0.19045.4529]',
    '(c) Kovai Enterprise Workstation. Type "help" or click Run Script.',
  ]);
  const [edgeTab, setEdgeTab] = useState<'portal' | 'telemetry'>('portal');
  const [noteText, setNoteText] = useState('');
  const [noteSavedMsg, setNoteSavedMsg] = useState('');
  const [calcExpr, setCalcExpr] = useState('0');

  const files = useMemo(
    () => (pcContext ? getPresetFiles(pcContext.kind) : []),
    [pcContext],
  );

  useEffect(() => {
    if (!open || !pcContext) return;
    setStartOpen(false);
    setSelectedFolder('Lab_Assignments');
    setSelectedFileIdx(0);
    const first = getPresetFiles(pcContext.kind)[0];
    setCodeDraft(first?.content ?? '');
    setTermLines([
      `Microsoft Windows 10 Pro · ${pcContext.buildingName}`,
      `Logged in as: ${pcContext.roleTitle ?? pcContext.labTitle} (${pcContext.pcId})`,
      'Ready. Type "help", "dir", "ipconfig", "systeminfo" or Run active file.',
    ]);
    try {
      const saved = localStorage.getItem(`kovai_win10_note_${pcContext.kind}`);
      setNoteText(
        saved ??
          `Lab Notes - ${pcContext.buildingName}\nSession Time: ${gameTimeLabel}\n`,
      );
    } catch {
      setNoteText(`Lab Notes - ${pcContext.buildingName}\n`);
    }
    setNoteSavedMsg('');
    setCalcExpr('0');
  }, [open, pcContext, gameTimeLabel]);

  if (!open || !pcContext) return null;

  const roleLabel = pcContext.roleTitle ?? pcContext.labTitle;
  const activeFile = files[selectedFileIdx] ?? files[0];
  const folderFiles = files.filter((f) => f.folder === selectedFolder);

  const runCommand = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;
    const lc = cmd.toLowerCase();
    let out: string[] = [];
    if (lc === 'cls' || lc === 'clear') {
      setTermLines([]);
      setCmdInput('');
      return;
    } else if (lc === 'help') {
      out = [
        'Available commands: dir, ls, whoami, ipconfig, systeminfo, python, run, cls',
      ];
    } else if (lc === 'dir' || lc === 'ls') {
      out = files.map((f) => `  <FILE>   ${f.folder}\\${f.name}`);
    } else if (lc === 'whoami') {
      out = [`kovai-domain\\${roleLabel.toLowerCase().replace(/\s+/g, '_')}`];
    } else if (lc === 'ipconfig') {
      out = [
        'Ethernet adapter KovaiFiber:',
        '   IPv4 Address . . . : 10.38.42.118',
        '   Subnet Mask . . . . : 255.255.255.0',
        '   Default Gateway . . : 10.38.42.1',
      ];
    } else if (lc === 'systeminfo') {
      out = [
        'OS Name:          Microsoft Windows 10 Pro',
        'OS Version:       10.0.19045 N/A Build 19045',
        `System Model:     Kovai Workstation (${pcContext.labTitle})`,
        'Processor:        Intel Core i7 · 16 GB RAM · DirectX 12',
      ];
    } else if (lc === 'run' || lc.startsWith('python') || lc.startsWith('npx')) {
      out = simulateRunCode(codeDraft, activeFile?.name ?? 'script.py', pcContext.kind);
    } else {
      out = [`'${cmd}' completed cleanly (exit 0).`];
    }
    setTermLines((prev) => [...prev.slice(-14), `PS C:\\Users\\Kovai> ${cmd}`, ...out]);
    setCmdInput('');
  };

  const pressCalc = (key: string) => {
    if (key === 'C') {
      setCalcExpr('0');
      return;
    }
    if (key === '⌫') {
      setCalcExpr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '=') {
      try {
        const sanitized = calcExpr.replace(/×/g, '*').replace(/÷/g, '/').replace(/[^0-9+\-*/.() ]/g, '');
        if (!sanitized) return;
        const result = Function(`"use strict"; return (${sanitized});`)();
        if (typeof result === 'number' && Number.isFinite(result)) {
          setCalcExpr(String(Math.round(result * 100000) / 100000));
        }
      } catch {
        setCalcExpr('Error');
      }
      return;
    }
    setCalcExpr((prev) => (prev === '0' || prev === 'Error' ? key : `${prev}${key}`));
  };

  const desktopApps: { id: AppId; label: string; icon: string }[] = [
    { id: 'explorer', label: 'This PC', icon: '🖥️' },
    { id: 'vscode', label: 'VS Code & CMD', icon: '💻' },
    { id: 'edge', label: 'Microsoft Edge', icon: '🌐' },
    { id: 'notepad', label: 'Notepad', icon: '📝' },
    { id: 'calc', label: 'Calculator', icon: '🧮' },
  ];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Windows 10 Workstation - ${pcContext.buildingName}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(920px, 95vw)',
          height: 'min(600px, 88vh)',
          borderRadius: 12,
          border: '6px solid #1e293b',
          boxShadow: '0 24px 60px rgba(0,0,0,0.75)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
          background:
            'radial-gradient(circle at 65% 38%, #38bdf8 0%, #0369a1 38%, #0c2340 78%, #061326 100%)',
          fontFamily: '"Segoe UI", system-ui, sans-serif',
          color: '#f8fafc',
        }}
      >
        {/* Top Monitor Frame Label + Quick Exit */}
        <div
          style={{
            background: '#0f172a',
            padding: '5px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 11,
            color: '#94a3b8',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <span>
            DELL OptiPlex · Windows 10 Pro · <strong style={{ color: '#e2e8f0' }}>{pcContext.buildingName}</strong> ({pcContext.labTitle})
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#dc2626',
              color: '#fff',
              border: 'none',
              borderRadius: 4,
              padding: '2px 10px',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Stand Up [Esc]
          </button>
        </div>

        {/* Desktop Canvas Area */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', padding: 12, gap: 12, overflow: 'hidden' }}>
          {/* Left Desktop Shortcut Icons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 78, flexShrink: 0 }}>
            {desktopApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  setActiveApp(app.id);
                  setStartOpen(false);
                }}
                style={{
                  background: activeApp === app.id ? 'rgba(255,255,255,0.18)' : 'transparent',
                  border: activeApp === app.id ? '1px solid rgba(255,255,255,0.35)' : '1px solid transparent',
                  borderRadius: 6,
                  padding: '6px 4px',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 3,
                  textShadow: '0 1px 3px rgba(0,0,0,0.8)',
                }}
              >
                <span style={{ fontSize: 22 }}>{app.icon}</span>
                <span style={{ fontSize: 10, lineHeight: 1.15, textAlign: 'center' }}>{app.label}</span>
              </button>
            ))}
          </div>

          {/* Active Windows 10 Application Window */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              background: activeApp === 'vscode' ? '#1e1e1e' : '#ffffff',
              color: activeApp === 'vscode' ? '#e2e8f0' : '#0f172a',
              borderRadius: 6,
              border: '1px solid rgba(0,0,0,0.45)',
              boxShadow: '0 14px 36px rgba(0,0,0,0.48)',
              overflow: 'hidden',
            }}
          >
            {/* Win10 Window Title Bar */}
            <div
              style={{
                height: 32,
                background: activeApp === 'vscode' ? '#252526' : '#f1f5f9',
                color: activeApp === 'vscode' ? '#f8fafc' : '#0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 10px',
                fontSize: 12,
                fontWeight: 600,
                borderBottom: '1px solid rgba(148,163,184,0.28)',
              }}
            >
              <span>
                {desktopApps.find((a) => a.id === activeApp)?.icon}{' '}
                {desktopApps.find((a) => a.id === activeApp)?.label} — {pcContext.labTitle}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <span style={{ opacity: 0.55 }}>—</span>
                <span style={{ opacity: 0.55 }}>▢</span>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                    fontWeight: 700,
                  }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* App Content */}
            {activeApp === 'vscode' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ display: 'flex', gap: 6, padding: '6px 10px', background: '#2d2d30', alignItems: 'center', flexWrap: 'wrap' }}>
                  {files.map((f, idx) => (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => {
                        setSelectedFileIdx(idx);
                        setCodeDraft(f.content);
                      }}
                      style={{
                        padding: '3px 9px',
                        fontSize: 11,
                        borderRadius: 4,
                        border: 'none',
                        cursor: 'pointer',
                        background: idx === selectedFileIdx ? '#007acc' : '#3e3e42',
                        color: '#fff',
                      }}
                    >
                      {f.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => runCommand('run')}
                    style={{
                      marginLeft: 'auto',
                      padding: '4px 12px',
                      borderRadius: 4,
                      border: 'none',
                      background: '#16a34a',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ▶ Run Script
                  </button>
                </div>
                <textarea
                  value={codeDraft}
                  onChange={(e) => setCodeDraft(e.target.value)}
                  spellCheck={false}
                  style={{
                    flex: 1,
                    background: '#1e1e1e',
                    color: '#d4d4d4',
                    fontFamily: 'Consolas, monospace',
                    fontSize: 12,
                    padding: 10,
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                  }}
                />
                <div
                  style={{
                    height: 150,
                    background: '#0c0c0c',
                    borderTop: '1px solid #334155',
                    display: 'flex',
                    flexDirection: 'column',
                    padding: '6px 10px',
                    fontFamily: 'Consolas, monospace',
                    fontSize: 11,
                  }}
                >
                  <div style={{ flex: 1, overflowY: 'auto', color: '#86efac', lineHeight: 1.4 }}>
                    {termLines.map((line, li) => (
                      <div key={li}>{line}</div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runCommand(cmdInput);
                    }}
                    style={{ display: 'flex', gap: 6, marginTop: 4 }}
                  >
                    <span style={{ color: '#38bdf8' }}>PS C:\&gt;</span>
                    <input
                      type="text"
                      value={cmdInput}
                      onChange={(e) => setCmdInput(e.target.value)}
                      placeholder="Type help, dir, ipconfig, systeminfo, cls..."
                      style={{
                        flex: 1,
                        background: 'transparent',
                        border: 'none',
                        color: '#f8fafc',
                        outline: 'none',
                        fontSize: 11,
                        fontFamily: 'Consolas, monospace',
                      }}
                    />
                  </form>
                </div>
              </div>
            )}

            {activeApp === 'explorer' && (
              <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                <div style={{ width: 170, background: '#f8fafc', borderRight: '1px solid #cbd5e1', padding: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 6 }}>Quick Access</div>
                  {(['Lab_Assignments', 'Documents', 'Downloads'] as const).map((folder) => (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => setSelectedFolder(folder)}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '6px 8px',
                        borderRadius: 4,
                        border: 'none',
                        cursor: 'pointer',
                        background: selectedFolder === folder ? '#dbeafe' : 'transparent',
                        color: '#0f172a',
                        fontSize: 12,
                        fontWeight: selectedFolder === folder ? 700 : 500,
                      }}
                    >
                      📁 {folder}
                    </button>
                  ))}
                </div>
                <div style={{ flex: 1, padding: 14, overflowY: 'auto' }}>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>
                    Local Disk (C:) &gt; Users &gt; KovaiLab &gt; {selectedFolder}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                    {folderFiles.map((f) => (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => {
                          const realIdx = files.findIndex((x) => x.name === f.name);
                          if (realIdx >= 0) {
                            setSelectedFileIdx(realIdx);
                            setCodeDraft(f.content);
                            setActiveApp('vscode');
                          }
                        }}
                        style={{
                          padding: 10,
                          borderRadius: 6,
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ fontSize: 20 }}>📄</div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>{f.name}</div>
                        <div style={{ fontSize: 10, color: '#64748b' }}>Open in VS Code</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeApp === 'edge' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '6px 10px', background: '#e2e8f0', display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setEdgeTab('portal')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      border: 'none',
                      cursor: 'pointer',
                      background: edgeTab === 'portal' ? '#fff' : '#cbd5e1',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    🏢 {pcContext.buildingName} Intranet
                  </button>
                  <button
                    type="button"
                    onClick={() => setEdgeTab('telemetry')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      border: 'none',
                      cursor: 'pointer',
                      background: edgeTab === 'telemetry' ? '#fff' : '#cbd5e1',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    ☕ Kovai Economy &amp; Car Market
                  </button>
                </div>
                <div style={{ flex: 1, padding: 16, overflowY: 'auto', background: '#f8fafc' }}>
                  {edgeTab === 'portal' ? (
                    <div>
                      <h3 style={{ margin: '0 0 6px', fontSize: 17, color: '#0369a1' }}>
                        {pcContext.buildingName} — Internal Portal
                      </h3>
                      <p style={{ margin: '0 0 12px', fontSize: 13, color: '#334155' }}>
                        Workstation Role: <strong>{roleLabel}</strong> · Lab Station: <strong>{pcContext.labTitle}</strong>
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div style={{ padding: 12, background: '#fff', borderRadius: 8, border: '1px solid #cbd5e1' }}>
                          <div style={{ fontSize: 11, color: '#64748b' }}>OS &amp; Network Status</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: '#15803d', marginTop: 4 }}>
                            Windows 10 Pro · Online (42 Mbps)
                          </div>
                        </div>
                        <div style={{ padding: 12, background: '#fff', borderRadius: 8, border: '1px solid #cbd5e1' }}>
                          <div style={{ fontSize: 11, color: '#64748b' }}>Kovai Shift Time</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>
                            {gameTimeLabel}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h3 style={{ margin: '0 0 8px', fontSize: 17, color: '#0f172a' }}>
                        Kovai Nagar Financial &amp; Showroom Live Feed
                      </h3>
                      <p style={{ fontSize: 13, color: '#334155' }}>
                        Current Cash Balance: <strong style={{ color: '#15803d' }}>₹{playerCash.toLocaleString('en-IN')}</strong>
                      </p>
                      <div style={{ padding: 12, background: '#fff', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12, lineHeight: 1.55 }}>
                        <strong>Maruti Suzuki Arena Showroom Exchange Offer:</strong><br />
                        Bring or trade any old vehicle to pay only <strong>50% (Half Amount)</strong> for Swift, Dzire, WagonR, Nexon, Bolero, Thar, Scorpio Classic, or Innova Crysta!
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeApp === 'notepad' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '6px 10px', background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 11, color: '#475569' }}>notes_{pcContext.kind}.txt</span>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {noteSavedMsg && <span style={{ fontSize: 11, color: '#15803d' }}>{noteSavedMsg}</span>}
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.setItem(`kovai_win10_note_${pcContext.kind}`, noteText);
                          setNoteSavedMsg('Saved!');
                        } catch {
                          setNoteSavedMsg('Saved in session');
                        }
                      }}
                      style={{
                        padding: '3px 10px',
                        borderRadius: 4,
                        border: 'none',
                        background: '#0284c7',
                        color: '#fff',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Save Note
                    </button>
                  </div>
                </div>
                <textarea
                  value={noteText}
                  onChange={(e) => {
                    setNoteText(e.target.value);
                    setNoteSavedMsg('');
                  }}
                  style={{
                    flex: 1,
                    padding: 12,
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                    fontFamily: 'Consolas, monospace',
                    fontSize: 13,
                    color: '#0f172a',
                  }}
                />
              </div>
            )}

            {activeApp === 'calc' && (
              <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#f3f4f6' }}>
                <div style={{ width: 260, background: '#e5e7eb', borderRadius: 8, padding: 12, border: '1px solid #cbd5e1' }}>
                  <div
                    style={{
                      background: '#fff',
                      padding: '10px 12px',
                      borderRadius: 6,
                      textAlign: 'right',
                      fontSize: 22,
                      fontWeight: 700,
                      marginBottom: 10,
                      overflowX: 'auto',
                    }}
                  >
                    {calcExpr}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                    {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', 'C', '0', '⌫', '+', '.', '(', ')', '='].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => pressCalc(k)}
                        style={{
                          padding: '9px 0',
                          borderRadius: 5,
                          border: '1px solid #cbd5e1',
                          background: k === '=' ? '#0078d7' : '#fff',
                          color: k === '=' ? '#fff' : '#0f172a',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Windows 10 Start Menu Popup */}
          {startOpen && (
            <div
              style={{
                position: 'absolute',
                left: 8,
                bottom: 8,
                width: 260,
                background: 'rgba(15, 23, 42, 0.96)',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                borderRadius: 8,
                padding: 12,
                boxShadow: '0 12px 30px rgba(0,0,0,0.6)',
                zIndex: 10,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8', marginBottom: 8 }}>
                ⊞ Windows 10 Start · {roleLabel}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {desktopApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setActiveApp(app.id);
                      setStartOpen(false);
                    }}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 6,
                      border: 'none',
                      background: '#0078d7',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {app.icon} {app.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClose}
                style={{
                  width: '100%',
                  marginTop: 10,
                  padding: '6px 10px',
                  borderRadius: 5,
                  border: 'none',
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                ⏻ Log Off &amp; Leave PC
              </button>
            </div>
          )}
        </div>

        {/* Bottom Windows 10 Taskbar */}
        <div
          style={{
            height: 38,
            background: 'rgba(15, 23, 42, 0.94)',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 10px',
            gap: 8,
            fontSize: 12,
          }}
        >
          <button
            type="button"
            onClick={() => setStartOpen((v) => !v)}
            style={{
              background: startOpen ? '#0078d7' : 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: 'none',
              borderRadius: 4,
              padding: '4px 10px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
            title="Start Menu"
          >
            ⊞ Start
          </button>
          <div style={{ display: 'flex', gap: 4, flex: 1, overflowX: 'auto' }}>
            {desktopApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  setActiveApp(app.id);
                  setStartOpen(false);
                }}
                style={{
                  background: activeApp === app.id ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
                  borderBottom: activeApp === app.id ? '2px solid #38bdf8' : '2px solid transparent',
                  borderTop: 'none',
                  borderLeft: 'none',
                  borderRight: 'none',
                  color: '#f8fafc',
                  padding: '4px 8px',
                  fontSize: 11,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {app.icon} {app.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: '#cbd5e1' }}>
            <span>📶 KovaiFiber</span>
            <span>🔋 100%</span>
            <span style={{ fontWeight: 700, color: '#fff' }}>{gameTimeLabel}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
