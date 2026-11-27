import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './image-crop-field.css'

const VIEW_SIZE = 360

export default function ImageCropField({ label, value = '', fallback = '＋', onChange }) {
  const inputRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const dragRef = useRef(null)
  const [source, setSource] = useState(null)
  const [dimensions, setDimensions] = useState(null)
  const [viewWidth, setViewWidth] = useState(VIEW_SIZE)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [cameraOpen, setCameraOpen] = useState(false)
  const [error, setError] = useState('')
  const viewportRef = useRef(null)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  const closeCrop = () => {
    stopCamera()
    setCameraOpen(false)
    setSource((current) => {
      if (current?.url) URL.revokeObjectURL(current.url)
      return null
    })
    setDimensions(null)
    setError('')
  }

  const useImage = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Pilih file gambar yang valid.')
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Ukuran gambar maksimal 12 MB.')
      return
    }
    setError('')
    const url = URL.createObjectURL(file)
    setSource((current) => {
      if (current?.url) URL.revokeObjectURL(current.url)
      return { file, url }
    })
    setDimensions(null)
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    setCameraOpen(false)
    stopCamera()
  }

  const editCurrent = async () => {
    if (!value) { inputRef.current?.click(); return }
    setError('')
    try {
      const response = await fetch(value)
      const blob = await response.blob()
      const mime = blob.type.startsWith('image/') ? blob.type : 'image/png'
      useImage(new File([blob], 'foto-tersimpan.png', { type: mime }))
    } catch {
      setError('Foto tidak dapat dibuka untuk diatur ulang.')
    }
  }

  useEffect(() => {
    if (!source?.url) return undefined
    const image = new Image()
    image.onload = () => setDimensions({ width: image.naturalWidth, height: image.naturalHeight })
    image.onerror = () => setError('Gambar tidak dapat dibuka.')
    image.src = source.url
    return () => { image.onload = null; image.onerror = null }
  }, [source?.url])

  useEffect(() => {
    if (!source?.url || !viewportRef.current) return undefined
    const element = viewportRef.current
    const update = () => setViewWidth(Math.min(VIEW_SIZE, element.getBoundingClientRect().width || VIEW_SIZE))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [source?.url, cameraOpen])

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current
  }, [cameraOpen])

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    if (source?.url) URL.revokeObjectURL(source.url)
  }, [source?.url])

  const startCamera = async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Kamera tidak tersedia. Buka aplikasi melalui localhost atau HTTPS.')
      return
    }
    try {
      stopCamera()
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      setCameraOpen(true)
    } catch {
      setError('Kamera tidak dapat dibuka. Periksa izin kamera pada browser.')
    }
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video?.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      if (blob) useImage(new File([blob], 'foto-kamera.jpg', { type: 'image/jpeg' }))
    }, 'image/jpeg', .92)
  }

  const cropAndUse = () => {
    if (!source?.url || !dimensions) return
    const image = new Image()
    image.onload = () => {
      const scale = Math.max(viewWidth / dimensions.width, viewWidth / dimensions.height) * zoom
      const imageWidth = dimensions.width * scale
      const imageHeight = dimensions.height * scale
      const left = (viewWidth - imageWidth) / 2 + offset.x
      const top = (viewWidth - imageHeight) / 2 + offset.y
      const sx = Math.max(0, Math.min(dimensions.width - viewWidth / scale, -left / scale))
      const sy = Math.max(0, Math.min(dimensions.height - viewWidth / scale, -top / scale))
      const side = Math.min(dimensions.width - sx, dimensions.height - sy, viewWidth / scale)
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 512
      canvas.getContext('2d').drawImage(image, sx, sy, side, side, 0, 0, 512, 512)
      canvas.toBlob((blob) => {
        if (!blob) { setError('Foto tidak dapat diproses.'); return }
        onChange(new File([blob], 'foto-crop.png', { type: 'image/png' }))
        closeCrop()
      }, 'image/png')
    }
    image.onerror = () => setError('Gambar tidak dapat dipotong.')
    image.src = source.url
  }

  const baseScale = dimensions ? Math.max(viewWidth / dimensions.width, viewWidth / dimensions.height) * zoom : 1
  const imageWidth = dimensions ? dimensions.width * baseScale : viewWidth
  const imageHeight = dimensions ? dimensions.height * baseScale : viewWidth
  const imageLeft = (viewWidth - imageWidth) / 2 + offset.x
  const imageTop = (viewWidth - imageHeight) / 2 + offset.y

  const startDrag = (event) => {
    if (!dimensions || cameraOpen) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { x: event.clientX, y: event.clientY }
  }
  const drag = (event) => {
    if (!dragRef.current || !dimensions) return
    const dx = event.clientX - dragRef.current.x
    const dy = event.clientY - dragRef.current.y
    dragRef.current = { x: event.clientX, y: event.clientY }
    setOffset((current) => {
      const nextX = current.x + dx
      const nextY = current.y + dy
      const maxX = Math.max(0, (imageWidth - viewWidth) / 2)
      const maxY = Math.max(0, (imageHeight - viewWidth) / 2)
      return { x: Math.max(-maxX, Math.min(maxX, nextX)), y: Math.max(-maxY, Math.min(maxY, nextY)) }
    })
  }

  return <div className="image-crop-field">
    <button type="button" className="image-crop-preview" onClick={editCurrent} aria-label={value ? 'Atur ulang posisi crop foto' : 'Pilih foto'} title={value ? 'Klik untuk mengatur ulang posisi foto' : 'Pilih foto'}>
      {value ? <img src={value} alt="Pratinjau foto"/> : <span>{fallback}</span>}
      <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z"/></svg></i>
    </button>
    <button type="button" className="subtle-button image-crop-upload" onClick={() => { setError(''); inputRef.current?.click() }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/></svg>{label || 'Pilih foto'}
    </button>
    <button type="button" className="subtle-button image-crop-camera" onClick={startCamera}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h-4L8 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></svg>Ambil foto
    </button>
    <input ref={inputRef} className="image-crop-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { useImage(event.target.files?.[0]); event.target.value = '' }}/>
    {error && !source && <small className="image-crop-error">{error}</small>}
    {source && createPortal(<div className="image-crop-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeCrop()}>
      <section className="image-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="image-crop-title">
        <header className="image-crop-header"><div><span>SESUAIKAN FOTO</span><h2 id="image-crop-title">Atur posisi foto</h2><p>Geser foto untuk mengatur bagian yang akan digunakan.</p></div><button type="button" aria-label="Tutup" onClick={closeCrop}><svg viewBox="0 0 24 24"><path d="m7 7 10 10M17 7 7 17"/></svg></button></header>
        {cameraOpen ? <div className="image-camera-stage"><video ref={videoRef} autoPlay playsInline muted/></div> : <div ref={viewportRef} className="image-crop-viewport" onPointerDown={startDrag} onPointerMove={drag} onPointerUp={() => { dragRef.current = null }} onPointerCancel={() => { dragRef.current = null }}>
          {dimensions && <img src={source.url} alt="Potong foto" draggable="false" style={{ width:imageWidth, height:imageHeight, left:imageLeft, top:imageTop }}/>}<span className="crop-corner crop-corner-top-left"/><span className="crop-corner crop-corner-top-right"/><span className="crop-corner crop-corner-bottom-left"/><span className="crop-corner crop-corner-bottom-right"/>
        </div>}
        {cameraOpen ? <p className="image-camera-hint">Posisikan wajah di tengah, lalu ambil foto.</p> : <label className="image-crop-zoom">Perbesar foto<input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(event) => setZoom(Number(event.target.value))}/></label>}
        {error && <p className="image-crop-error">{error}</p>}
        <footer className="image-crop-actions"><button type="button" className="subtle-button" onClick={closeCrop}>Batal</button>{cameraOpen ? <button type="button" className="primary-button" onClick={capturePhoto}>Ambil foto</button> : <button type="button" className="primary-button" disabled={!dimensions} onClick={cropAndUse}>Pakai foto</button>}</footer>
      </section>
    </div>, document.body)}
  </div>
}
