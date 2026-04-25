import { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { runGaleShapley, generateRandomPrefs, DEFAULT_PREFS } from './gs';
import type { Preferences, PersonId } from './gs';

const ROW_HEIGHT = '85px';

export default function App() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [roundIndex, setRoundIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [manipulatorNodes, setManipulatorNodes] = useState<Set<string>>(new Set());
  const logEndRef = useRef<HTMLDivElement>(null);

  const trace = useMemo(() => runGaleShapley(prefs.proposers, prefs.acceptors), [prefs]);
  const currentState = trace[roundIndex];
  const isFinalStep = roundIndex === trace.length - 1;

  useEffect(() => {
    let timer: any;
    if (isPlaying && roundIndex < trace.length - 1) {
      timer = setTimeout(() => setRoundIndex(prev => prev + 1), 800);
    } else {
      setIsPlaying(false);
    }
    return () => clearTimeout(timer);
  }, [isPlaying, roundIndex, trace.length]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roundIndex]);

  // --- ハンドラー ---
  const handleDefault = () => { setPrefs(DEFAULT_PREFS); setRoundIndex(0); setIsPlaying(false); setManipulatorNodes(new Set()); };
  const handleRandom5x5 = () => { setPrefs(generateRandomPrefs(5)); setRoundIndex(0); setIsPlaying(false); setManipulatorNodes(new Set()); };
  const handleReplay = () => { setRoundIndex(0); setIsPlaying(true); };

  const toggleManipulator = (aId: string) => {
    setManipulatorNodes(prev => {
      const newSet = new Set(prev);
      if (newSet.has(aId)) {
        newSet.delete(aId);
        setPrefs(p => ({ ...p, acceptors: { ...p.acceptors, [aId]: DEFAULT_PREFS.acceptors[aId] } }));
      } else {
        newSet.add(aId);
      }
      return newSet;
    });
    setRoundIndex(0);
  };

  const movePref = (aId: string, fromIndex: number) => {
    if (!manipulatorNodes.has(aId)) return;
    const newAcceptors = { ...prefs.acceptors };
    const newList = [...newAcceptors[aId]];
    const toIndex = fromIndex - 1;
    if (toIndex < 0) return;
    const [movedItem] = newList.splice(fromIndex, 1);
    newList.splice(toIndex, 0, movedItem);
    setPrefs({ ...prefs, acceptors: { ...newAcceptors, [aId]: newList } });
    setRoundIndex(0);
  };

  // --- 修正：震えながら弾き出される演出 ---
  const renderPNode = (id: string, isRejected: boolean) => (
    <motion.div
      key={id}
      layoutId={id}
      layout
      // 振られた状態ならx軸を揺らす
      animate={isRejected ? { 
        x: [0, -5, 5, -5, 5, 0],
        rotate: [0, -2, 2, -2, 2, 0] 
      } : { x: 0, rotate: 0 }}
      transition={{ duration: 0.5 }}
      style={{
        padding: '6px 12px',
        backgroundColor: '#fff',
        border: '2px solid #4f46e5',
        borderRadius: '6px',
        fontWeight: 800,
        fontSize: '0.85rem',
        color: '#1e40af',
        boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
        zIndex: 100,
        position: 'relative',
        cursor: 'default'
      }}
    >
      {id}
    </motion.div>
  );

  const getRoundSummary = (idx: number): string[] => {
    if (idx === 0) return ["System initialized."];
    const prev = trace[idx - 1];
    const curr = trace[idx];
    if (!prev || !curr) return [];
    const lines: string[] = [];
    const proposals: Record<string, string[]> = {};
    prev.freeMen.forEach(p => {
      const targetA = prefs.proposers[p][prev.proposalIndex[p]];
      if (!proposals[targetA]) proposals[targetA] = [];
      proposals[targetA].push(p);
    });
    Object.entries(proposals).forEach(([a, ps]) => {
      const winner = curr.engagements[a];
      const rejected = ps.filter(p => p !== winner);
      const ousted = (prev.engagements[a] && prev.engagements[a] !== winner) ? prev.engagements[a] : null;
      lines.push(`${ps.join(", ")} proposed to ${a}`);
      lines.push(`  → Kept: ${winner}`);
      if (rejected.length > 0) lines.push(`  → Rejected: ${rejected.join(", ")}`);
      if (ousted) lines.push(`  → Ousted: ${ousted}`);
    });
    return lines;
  };

  return (
    <div style={{ fontFamily: 'Inter, sans-serif', display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: '#f1f5f9' }}>
      
      <header style={headerStyle}>
        <h2 style={{ margin: 0, fontSize: '0.9rem', letterSpacing: '0.05em' }}>STABLE MATCHING AUDITOR</h2>
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          <button onClick={handleDefault} style={btnStyle}>Default</button>
          <button onClick={handleRandom5x5} style={btnStyle}>Random 5x5</button>
          <button onClick={handleReplay} style={btnStyle}>Replay</button>
          <button onClick={() => setIsPlaying(!isPlaying)} style={{ ...btnStyle, backgroundColor: isPlaying ? '#ef4444' : '#10b981', border: 'none', width: '80px' }}>
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, minWidth: '60px', textAlign: 'right' }}>Step {roundIndex}</span>
        </div>
      </header>

      <main style={{ display: 'flex', flex: 1, overflow: 'hidden', padding: '0.75rem', gap: '0.75rem' }}>
        
        {/* Proposers */}
        <div style={{ flex: 1.2, backgroundColor: '#fff', borderRadius: '12px', padding: '1rem', border: '1px solid #e2e8f0', overflowY: 'auto' }}>
          <h3 style={labelStyle}>Proposers</h3>
          {Object.keys(prefs.proposers).map(pId => {
            const currentTargetIdx = currentState?.proposalIndex[pId] ?? 0;
            const isFree = currentState?.freeMen.includes(pId);
            // 現在のラウンドで振られたか（ Step > 0 かつ freeMen にいる場合）
            const isRejected = roundIndex > 0 && isFree;

            return (
              <div key={pId} style={{ marginBottom: '10px', padding: '10px', borderRadius: '8px', backgroundColor: isFree ? '#eff6ff' : '#fff', border: isFree ? '1px solid #bfdbfe' : '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: ROW_HEIGHT, boxSizing: 'border-box' }}>
                <div style={{ flex: 1, textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.85rem', color: isFree ? '#1e40af' : '#64748b', minWidth: '30px' }}>{pId}</span>
                    <div style={{ fontSize: '0.65rem', padding: '2px 8px', borderRadius: '4px', backgroundColor: isFree ? '#dbeafe' : '#f1f5f9', color: isFree ? '#1e40af' : '#64748b', minWidth: '85px', textAlign: 'center', fontWeight: 700, border: isFree ? '1px solid #bfdbfe' : '1px solid #e2e8f0' }}>{isFree ? '🚀 Free' : '🔒 Matched'}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {prefs.proposers[pId].map((aId, idx) => {
                      const isPast = idx < currentTargetIdx;
                      return (
                        <div key={aId} style={{ fontSize: '0.65rem', padding: '2px 6px', borderRadius: '3px', border: '1px solid #e2e8f0', backgroundColor: idx === currentTargetIdx ? '#4f46e5' : isPast ? '#f1f5f9' : '#fff', color: idx === currentTargetIdx ? '#fff' : isPast ? '#94a3b8' : '#475569', textDecoration: isPast ? 'line-through' : 'none', opacity: isPast ? 0.5 : 1 }}>{aId}</div>
                      );
                    })}
                  </div>
                </div>
                <div style={{ width: '60px', display: 'flex', justifyContent: 'center' }}>
                  <AnimatePresence initial={false}>{isFree && renderPNode(pId, isRejected)}</AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>

        {/* Acceptors */}
        <div style={{ flex: 1.5, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ flex: 1, backgroundColor: '#fff', borderRadius: '12px', padding: '1rem', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            <h3 style={labelStyle}>Acceptors</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, overflowY: 'auto' }}>
              {Object.keys(prefs.acceptors).map(aId => {
                const partner = currentState?.engagements[aId];
                const isManipulator = manipulatorNodes.has(aId);
                return (
                  <div key={aId} style={{ padding: '10px', border: isManipulator ? '2px solid #ef4444' : '1px solid #e2e8f0', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '15px', backgroundColor: partner ? '#fffbeb' : '#fff', height: ROW_HEIGHT, boxSizing: 'border-box' }}>
                    <div style={{ width: '60px', minHeight: '45px', display: 'flex', justifyContent: 'center', alignItems: 'center', border: '1px dashed #cbd5e0', borderRadius: '6px', backgroundColor: partner ? '#fff' : '#f8fafc' }}>
                      <AnimatePresence initial={false}>{partner && renderPNode(partner, false)}</AnimatePresence>
                    </div>
                    <div style={{ flex: 1, textAlign: 'left' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                           <span style={{ fontWeight: 'bold', fontSize: '0.85rem' }}>{aId}</span>
                           {isManipulator && <span style={{backgroundColor: '#fee2e2', color: '#ef4444', fontSize: '0.6rem', padding: '1px 5px', borderRadius: '4px', fontWeight: 800, border: '1px solid #fca5a5'}}>⚠️ MANIPULATOR</span>}
                        </div>
                        <button onClick={() => toggleManipulator(aId)} style={{ fontSize: '0.6rem', padding: '2px 4px', cursor: 'pointer', opacity: 0.5, border: '1px solid #ccc', borderRadius: '3px' }}>⚙️</button>
                      </div>
                      <div style={{ fontSize: '0.6rem', color: '#94a3b8', marginBottom: '2px' }}>True: {DEFAULT_PREFS.acceptors[aId]?.join(' > ')}</div>
                      <div style={{ display: 'flex', gap: '4px' }}>{isManipulator ? prefs.acceptors[aId].map((pId, idx) => (<button key={pId} onClick={() => movePref(aId, idx)} style={tagStyle}>{pId}</button>)) : <span style={{ fontSize: '0.65rem', color: '#cbd5e0' }}>[Stable Mode]</span>}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={auditFooterStyle}>
              <span style={{color: '#f59e0b', fontWeight: 800}}>AUDIT RESULT for A1:</span> {" "}
              {isFinalStep ? (<span>{trace[trace.length-1]?.engagements?.A1 === 'P3' ? '🎉 HACK SUCCESS (P3 obtained!)' : `A1 matched with ${trace[trace.length-1]?.engagements?.A1 || '-'}`}</span>) : (<span style={{opacity: 0.5, fontStyle: 'italic'}}>Analysis in progress...</span>)}
            </div>
          </div>
        </div>

        {/* Audit Log (左寄せ) */}
        <div style={logContainerStyle}>
          <h3 style={{ ...labelStyle, color: '#f1f5f9', borderBottom: '1px solid #1e293b', paddingBottom: '0.5rem', textAlign: 'left' }}>AUDIT LOG</h3>
          <div style={{ flex: 1, overflowY: 'auto', fontSize: '0.7rem', color: '#94a3b8', textAlign: 'left' }}>
            {trace.slice(0, roundIndex + 1).map((_, i) => (
              <div key={i} onClick={() => setRoundIndex(i)} style={{ marginBottom: '8px', padding: '8px', cursor: 'pointer', borderRadius: '4px', borderLeft: i === roundIndex ? '3px solid #f59e0b' : '3px solid #334155', backgroundColor: i === roundIndex ? '#1e293b' : 'transparent', textAlign: 'left' }}>
                <div style={{ fontWeight: 'bold', color: i === roundIndex ? '#fff' : '#475569', marginBottom: '4px' }}>Step {i}</div>
                {getRoundSummary(i).map((line, j) => (
                  <div key={j} style={{ paddingLeft: '4px', color: i === roundIndex ? '#e2e8f0' : '#64748b', marginTop: '2px', whiteSpace: 'pre-wrap', textAlign: 'left' }}>{line.startsWith('  ') ? '' : '• '}{line}</div>
                ))}
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      </main>
    </div>
  );
}

const headerStyle = { padding: '0.8rem 2rem', backgroundColor: '#1e293b', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const btnStyle = { padding: '5px 12px', borderRadius: '4px', border: '1px solid #475569', backgroundColor: '#334155', color: '#fff', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 };
const tagStyle = { padding: '2px 6px', border: '1px solid #d1d5db', borderRadius: '4px', cursor: 'pointer', fontSize: '0.7rem', backgroundColor: '#fff' };
const labelStyle = { fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase' as const, marginBottom: '0.8rem', fontWeight: 700, letterSpacing: '0.05em' };
const auditFooterStyle = { marginTop: '1rem', padding: '10px', backgroundColor: '#1e293b', color: '#fff', borderRadius: '8px', fontSize: '0.7rem', textAlign: 'center' as const };
const logContainerStyle = { flex: 1, backgroundColor: '#0f172a', borderRadius: '12px', display: 'flex', flexDirection: 'column', padding: '1.2rem', textAlign: 'left' };