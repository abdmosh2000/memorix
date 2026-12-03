import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Renders a QR code as inline SVG in navy ink. */
export function QrCode({ value, size = 180, className = '' }: { value: string; size?: number; className?: string }) {
  const [svg, setSvg] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(value, {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: 'M',
      color: { dark: '#1C2742', light: '#0000' },
    })
      .then((out) => {
        if (active) setSvg(out);
      })
      .catch(() => {
        if (active) setSvg('');
      });
    return () => {
      active = false;
    };
  }, [value]);

  return (
    <div
      role="img"
      aria-label={`QR code for ${value}`}
      className={className}
      style={{ width: size, height: size }}
      // The SVG is generated locally by the qrcode library from our own URL.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
