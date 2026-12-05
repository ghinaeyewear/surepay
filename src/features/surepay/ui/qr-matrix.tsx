/**
 * QR renderer without native camera deps: computes the QR bit matrix in JS
 * (qrcode pkg) and draws it with react-native-svg.
 */
import React, { useMemo } from 'react'
import QRCode from 'qrcode'
import Svg, { Rect } from 'react-native-svg'

export function QrMatrix({ value, size = 180 }: { value: string; size?: number }) {
  const matrix = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'L' })
    return qr.modules
  }, [value])

  const count = matrix.size
  const cell = size / count

  const rects: React.ReactNode[] = []
  for (let i = 0; i < matrix.data.length; i++) {
    if (matrix.data[i]) {
      rects.push(<Rect key={i} x={i % count} y={Math.floor(i / count)} width={1.02} height={1.02} fill="#000" />)
    }
  }

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`}>
      <Rect width={count} height={count} fill="#fff" rx={0} />
      {rects}
    </Svg>
  )
}
