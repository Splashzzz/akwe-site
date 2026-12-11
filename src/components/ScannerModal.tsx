import { useEffect, useRef, useState } from 'react';
import { Camera, ScanLine } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { Modal } from './Modal';

export function ScannerModal({ prompt, onScan, onClose }: { prompt: string; onScan: (value: string) => void; onClose: () => void }) {
  const [error, setError] = useState('');
  const onScanRef = useRef(onScan);
  useEffect(() => { onScanRef.current = onScan; }, [onScan]);
  useEffect(() => {
    const scanner = new Html5Qrcode('bingo-camera-reader', { verbose: false });
    let active = true;
    void scanner.start({ facingMode: 'environment' }, { fps: 12, qrbox: { width: 230, height: 230 }, aspectRatio: 1 }, (decoded) => {
      if (!active) return;
      active = false;
      void scanner.stop().catch(() => undefined).finally(() => onScanRef.current(decoded));
    }, () => undefined).then(() => { if (!active && scanner.isScanning) void scanner.stop().catch(() => undefined); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Camera permission is required to scan.'); });
    return () => { active = false; if (scanner.isScanning) void scanner.stop().catch(() => undefined); };
  }, []);
  return <Modal title="Scan a classmate" onClose={onClose}>
    <div className="scan-target"><ScanLine size={17} /><span>Find: <strong>{prompt}</strong></span></div>
    <div className="scanner-frame"><div id="bingo-camera-reader" /><div className="scan-corners" /></div>
    {error ? <div className="inline-error"><Camera size={16} />{error}. Allow camera access and reopen the scanner.</div> : <p className="scanner-hint">Center their personal QR inside the frame.</p>}
  </Modal>;
}
