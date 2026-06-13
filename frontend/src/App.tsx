import { useState } from 'react';
import { Upload, Database, Activity, Hash, Box, Cpu, X, Save, Network } from 'lucide-react';
import { OpenDBC, SaveDBC } from '../wailsjs/go/main/App';
import './App.css';

function parseDBC(text: string) {
  const result = { messages: [] as any[], nodes: [] as string[] };
  let currentMsg: any = null;
  const lines = text.split('\n');
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('BU_:')) {
      const parts = trimmed.substring(4).split(/\s+/).filter(Boolean);
      result.nodes = parts;
    } else if (trimmed.startsWith('BO_ ')) {
      const parts = trimmed.split(/\s+/);
      if (parts.length >= 5) {
        currentMsg = {
          id: parseInt(parts[1], 10),
          name: parts[2].replace(':', ''),
          dlc: parseInt(parts[3], 10),
          sendingNode: parts[4],
          signals: []
        };
        result.messages.push(currentMsg);
      }
    } else if (trimmed.startsWith('SG_ ') && currentMsg) {
      let signalStr = trimmed;
      if (signalStr.includes(' M ') || signalStr.match(/ m\d+ /)) {
        signalStr = signalStr.replace(/ M /, ' ').replace(/ m\d+ /, ' ');
      }
      const regex = /SG_\s+(\w+)\s*:\s*(\d+)\|(\d+)@([01])([+-])\s*\(([^,]+),([^)]+)\)\s*\[([^|]+)\|([^\]]+)\]\s*"([^"]*)"\s+(.*)/;
      const match = signalStr.match(regex);
      if (match) {
        currentMsg.signals.push({
          name: match[1],
          startBit: parseInt(match[2], 10),
          length: parseInt(match[3], 10),
          isLittleEndian: match[4] === '1',
          isSigned: match[5] === '-',
          factor: parseFloat(match[6]),
          offset: parseFloat(match[7]),
          min: parseFloat(match[8]),
          max: parseFloat(match[9]),
          unit: match[10],
          receivers: match[11].split(',').map(r => r.trim())
        });
      }
    } else if (trimmed.startsWith('CM_ BO_ ')) {
       const match = trimmed.match(/CM_ BO_\s+(\d+)\s+"(.*)";/);
       if (match) {
         const id = parseInt(match[1], 10);
         const msg = result.messages.find(m => m.id === id);
         if (msg) msg.description = match[2];
       }
    } else if (trimmed.startsWith('CM_ SG_ ')) {
       const match = trimmed.match(/CM_ SG_\s+(\d+)\s+(\w+)\s+"(.*)";/);
       if (match) {
         const id = parseInt(match[1], 10);
         const msg = result.messages.find(m => m.id === id);
         if (msg) {
           const sig = msg.signals.find((s:any) => s.name === match[2]);
           if (sig) sig.description = match[3];
         }
       }
    }
  }
  return result;
}

function updateSignalInText(text: string, messageId: number, oldSignalName: string, newSig: any) {
  const lines = text.split('\n');
  let inMsg = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith(`BO_ ${messageId} `)) {
      inMsg = true;
    } else if (inMsg && line.startsWith('BO_ ')) {
      break;
    } else if (inMsg && line.startsWith(`SG_ ${oldSignalName} `)) {
      const endianChar = newSig.isLittleEndian ? '1' : '0';
      const signChar = newSig.isSigned ? '-' : '+';
      const receivers = newSig.receivers.join(',');
      lines[i] = ` SG_ ${newSig.name} : ${newSig.startBit}|${newSig.length}@${endianChar}${signChar} (${newSig.factor},${newSig.offset}) [${newSig.min}|${newSig.max}] "${newSig.unit}" ${receivers}`;
      break;
    }
  }
  return lines.join('\n');
}

function App() {
  const [messages, setMessages] = useState<any[]>([]);
  const [nodes, setNodes] = useState<string[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<any | null>(null);
  const [search, setSearch] = useState('');
  const [nodeFilter, setNodeFilter] = useState('All');
  
  const [filePath, setFilePath] = useState('');
  const [rawText, setRawText] = useState('');
  
  const [editingSignal, setEditingSignal] = useState<any | null>(null);
  const [originalSignalName, setOriginalSignalName] = useState<string>('');

  const handleOpenDBC = async () => {
    try {
      const result = await OpenDBC();
      if (result && result.path) {
        setFilePath(result.path);
        setRawText(result.content);
        const parsed = parseDBC(result.content);
        setMessages(parsed.messages);
        setNodes(parsed.nodes);
        setSelectedMessage(null);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSignalDoubleClick = (signal: any) => {
    setOriginalSignalName(signal.name);
    setEditingSignal({ ...signal });
  };

  const handleSaveSignal = async () => {
    if (!editingSignal || !selectedMessage) return;
    
    const newText = updateSignalInText(rawText, selectedMessage.id, originalSignalName, editingSignal);
    setRawText(newText);
    
    try {
      await SaveDBC(filePath, newText);
      
      const updatedMessages = messages.map(m => {
        if (m.id === selectedMessage.id) {
          const updatedSignals = m.signals.map((s:any) => s.name === originalSignalName ? editingSignal : s);
          return { ...m, signals: updatedSignals };
        }
        return m;
      });
      setMessages(updatedMessages);
      setSelectedMessage(updatedMessages.find(m => m.id === selectedMessage.id));
      setEditingSignal(null);
      
    } catch (e) {
      console.error(e);
      alert("Failed to save changes to disk!");
    }
  };

  const filteredMessages = messages.filter(m => {
    const hexId = `0x${Number(m.id).toString(16).toUpperCase()}`;
    const matchesSearch = m.name?.toLowerCase().includes(search.toLowerCase()) || 
                          m.id?.toString().includes(search) ||
                          hexId.toLowerCase().includes(search.toLowerCase());
    const matchesNode = nodeFilter === 'All' || m.sendingNode === nodeFilter;
    return matchesSearch && matchesNode;
  });

  return (
    <div className="app-container">
      <header className="header">
        <div className="header-title">
          <Database size={24} color="var(--accent-color)" />
          DBSee
        </div>
        <div className="header-actions">
          {filePath && <span className="monospace" style={{color: 'var(--text-secondary)', maxWidth: '400px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{filePath}</span>}
          <button className="btn" onClick={handleOpenDBC}>
            <Upload size={18} />
            Open DBC File
          </button>
        </div>
      </header>

      <main className="main-content">
        <aside className="sidebar" style={{display: 'flex', flexDirection: 'column'}}>
          {/* Nodes Section */}
          <div className="sidebar-header" style={{borderBottom: 'none', paddingBottom: '0'}}>
             <div style={{display: 'flex', alignItems: 'center', gap: '8px', color: '#fff', fontWeight: 600}}>
              <Network size={18} /> Network Nodes ({nodes.length})
            </div>
            <div style={{padding: '12px 0', display: 'flex', flexWrap: 'wrap', gap: '8px'}}>
              {nodes.map((node, i) => (
                <span key={i} className="badge" style={{backgroundColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.3)', color: 'var(--accent-hover)'}}>
                  <Cpu size={12} /> {node}
                </span>
              ))}
              {nodes.length === 0 && filePath && <div style={{color: 'var(--text-secondary)', fontSize: '0.9rem'}}>No nodes defined.</div>}
            </div>
          </div>
          
          <div style={{height: '1px', backgroundColor: 'var(--border-color)', margin: '0 16px'}}></div>

          {/* Messages Section */}
          <div className="sidebar-header">
            <div style={{display: 'flex', alignItems: 'center', gap: '8px', color: '#fff', fontWeight: 600}}>
              <Activity size={18} /> Messages ({messages.length})
            </div>
            <div style={{position: 'relative', marginTop: '12px'}}>
              <input 
                type="text" 
                placeholder="Search messages..." 
                className="search-input"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {nodes.length > 0 && (
                <select 
                  className="search-input" 
                  style={{marginTop: '8px', cursor: 'pointer'}}
                  value={nodeFilter}
                  onChange={e => setNodeFilter(e.target.value)}
                >
                  <option value="All">All Nodes</option>
                  {nodes.map(node => (
                    <option key={node} value={node}>{node}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
          
          <div className="message-list">
            {filteredMessages.map((msg, i) => (
              <div 
                key={msg.id || i} 
                className={`message-item ${selectedMessage?.id === msg.id ? 'active' : ''}`}
                onClick={() => setSelectedMessage(msg)}
              >
                <div className="message-header">
                  <span className="message-name">{msg.name || 'Unnamed Message'}</span>
                  <span className="message-id">ID: 0x{Number(msg.id).toString(16).toUpperCase()}</span>
                </div>
                <div className="message-meta">
                  DLC: {msg.dlc} bytes • {msg.signals.length} signals
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="details-pane">
          {!selectedMessage ? (
            <div className="empty-state">
              <Database size={64} />
              <h2>{messages.length > 0 ? "Select a message to view details" : "Open a DBC file to get started"}</h2>
            </div>
          ) : (
            <>
              <div className="details-header">
                <h1 className="details-title">
                  {selectedMessage.name}
                </h1>
                
                <div className="details-meta">
                  <span className="badge"><Hash size={14} /> ID: 0x{Number(selectedMessage.id).toString(16).toUpperCase()}</span>
                  <span className="badge"><Box size={14} /> Length: {selectedMessage.dlc} bytes</span>
                  <span className="badge"><Cpu size={14} /> Sender: {selectedMessage.sendingNode || '-'}</span>
                  <span className="badge"><Network size={14} /> Receivers: {Array.from(new Set(selectedMessage.signals.flatMap((s: any) => s.receivers))).join(', ') || '-'}</span>
                </div>
              </div>

              <div className="section-title">
                <Activity size={20} /> Signals
              </div>
              <p style={{color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.9rem'}}>Double-click a row to edit signal properties. Changes auto-save to disk.</p>
              
              <table className="signals-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Start Bit</th>
                    <th>Length</th>
                    <th>Endian</th>
                    <th>Type</th>
                    <th>Scale</th>
                    <th>Offset</th>
                    <th>Min</th>
                    <th>Max</th>
                    <th>Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedMessage.signals.map((sig: any, idx: number) => (
                    <tr key={sig.name || idx} onDoubleClick={() => handleSignalDoubleClick(sig)}>
                      <td className="signal-name">{sig.name}</td>
                      <td className="monospace">{sig.startBit}</td>
                      <td className="monospace">{sig.length} bits</td>
                      <td>{sig.isLittleEndian ? 'Intel' : 'Motorola'}</td>
                      <td>{sig.isSigned ? 'Signed' : 'Unsigned'}</td>
                      <td className="monospace">{sig.factor}</td>
                      <td className="monospace">{sig.offset}</td>
                      <td className="monospace">{sig.min}</td>
                      <td className="monospace">{sig.max}</td>
                      <td>{sig.unit || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      </main>

      {/* Editing Modal */}
      {editingSignal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Edit Signal</h3>
              <button className="btn btn-secondary" style={{padding: '4px', border: 'none', background: 'transparent'}} onClick={() => setEditingSignal(null)}>
                <X size={20} color="var(--text-secondary)" />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group full">
                <label>Name</label>
                <input type="text" value={editingSignal.name} onChange={e => setEditingSignal({...editingSignal, name: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Start Bit</label>
                <input type="number" value={editingSignal.startBit} onChange={e => setEditingSignal({...editingSignal, startBit: parseInt(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Length (bits)</label>
                <input type="number" value={editingSignal.length} onChange={e => setEditingSignal({...editingSignal, length: parseInt(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Scale Factor</label>
                <input type="number" step="any" value={editingSignal.factor} onChange={e => setEditingSignal({...editingSignal, factor: parseFloat(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Offset</label>
                <input type="number" step="any" value={editingSignal.offset} onChange={e => setEditingSignal({...editingSignal, offset: parseFloat(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Minimum</label>
                <input type="number" step="any" value={editingSignal.min} onChange={e => setEditingSignal({...editingSignal, min: parseFloat(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Maximum</label>
                <input type="number" step="any" value={editingSignal.max} onChange={e => setEditingSignal({...editingSignal, max: parseFloat(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Unit</label>
                <input type="text" value={editingSignal.unit} onChange={e => setEditingSignal({...editingSignal, unit: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Endianness</label>
                <select value={editingSignal.isLittleEndian ? "1" : "0"} onChange={e => setEditingSignal({...editingSignal, isLittleEndian: e.target.value === "1"})}>
                  <option value="1">Intel (Little Endian)</option>
                  <option value="0">Motorola (Big Endian)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Type</label>
                <select value={editingSignal.isSigned ? "1" : "0"} onChange={e => setEditingSignal({...editingSignal, isSigned: e.target.value === "1"})}>
                  <option value="1">Signed</option>
                  <option value="0">Unsigned</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setEditingSignal(null)}>Cancel</button>
              <button className="btn" onClick={handleSaveSignal}><Save size={16}/> Save to DBC</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
