import React, { useState, useEffect, useCallback, useRef } from 'react'
import bridgeModule from '@vkontakte/vk-bridge'
const bridge = bridgeModule?.default ?? bridgeModule
import quizConfig from './quizConfig'
import './App.css'

function generateShareCard(page) {
  return new Promise((resolve) => {
    const W = 1080, H = 1920
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = page.image.bg
    ctx.fillRect(0, 0, W, H)

    if (page.image.accent) {
      const grd = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, 520)
      grd.addColorStop(0, page.image.accent + '40')
      grd.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grd
      ctx.fillRect(0, 0, W, H)
    }

    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.font = '400 54px Georgia, serif'
    ctx.fillText('Мой сигнал —', W / 2, H * 0.42)

    const name = page.text.split('\n').filter(l => l.trim()).pop()
    ctx.fillStyle = page.image.accent || '#ffffff'
    ctx.font = 'bold 90px Georgia, serif'
    ctx.fillText(name, W / 2, H * 0.51)

    ctx.strokeStyle = (page.image.accent || '#ffffff') + '33'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(W / 2 - 100, H * 0.56)
    ctx.lineTo(W / 2 + 100, H * 0.56)
    ctx.stroke()

    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.font = '400 40px Georgia, serif'
    ctx.fillText('parallelwave', W / 2, H * 0.88)

    canvas.toBlob(resolve, 'image/jpeg', 0.92)
  })
}

async function shareResult(page) {
  const blob = await generateShareCard(page)
  const blobUrl = URL.createObjectURL(blob)
  const cleanup = () => URL.revokeObjectURL(blobUrl)

  bridge.send('VKWebAppShowStoryBox', {
    background_type: 'image',
    url: blobUrl,
    attachment: {
      text: 'open',
      type: 'url',
      url: 'https://vk.com/parallelwave'
    }
  }).then(cleanup).catch(() => {
    cleanup()
    const name = page.text.split('\n').filter(l => l.trim()).pop()
    bridge.send('VKWebAppShowWallPostBox', {
      message: `Мой сигнал — ${name}\n\nНайди свой: parallelwave · Между звуком и кодом`,
      attachments: 'https://vk.com/parallelwave'
    }).catch(() => {})
  })
}

function ShareButton({ page }) {
  const [sharing, setSharing] = useState(false)
  const isVK = new URLSearchParams(window.location.search).has('vk_app_id')
  if (!isVK) return null

  const handleShare = useCallback(async () => {
    setSharing(true)
    try {
      await shareResult(page)
    } catch (e) {
      console.error('Share failed:', e)
    } finally {
      setSharing(false)
    }
  }, [page])

  return (
    <button
      className="quiz-btn quiz-btn--share"
      style={{ borderColor: `${page.image.accent}66`, color: page.image.accent }}
      onClick={handleShare}
      disabled={sharing}
    >
      {sharing ? 'Открываем...' : 'Поделиться сигналом'}
    </button>
  )
}

function ImagePlaceholder({ image, type, pageId }) {
  const isFinish = type === 'finish'
  const [hasImage, setHasImage] = useState(false)
  const imageSrc = `/images/${pageId}.webp`

  useEffect(() => {
    setHasImage(false)
    const img = new Image()
    img.onload = () => setHasImage(true)
    img.src = imageSrc
  }, [imageSrc])

  return (
    <div
      className="quiz-image"
      style={{ backgroundColor: image.bg }}
    >
      {hasImage && (
        <div className="quiz-image-photo-wrapper">
          <img
            className="quiz-image-photo"
            src={imageSrc}
            alt={image.label}
          />
        </div>
      )}
      {hasImage && (
        <div
          className="quiz-image-fade"
          style={{ background: `linear-gradient(to bottom, transparent 0%, ${image.bg} 100%)` }}
        />
      )}
      {isFinish && image.accent && (
        <div
          className="quiz-image-glow"
          style={{ background: `radial-gradient(circle at 50% 30%, ${image.accent}33 0%, transparent 70%)` }}
        />
      )}
    </div>
  )
}

function TrackList({ tracks, accent }) {
  const [playing, setPlaying] = useState(null)
  const audioRef = useRef(null)

  const handleTrack = useCallback((track) => {
    if (playing === track.id) {
      audioRef.current.pause()
      setPlaying(null)
    } else {
      if (audioRef.current) {
        audioRef.current.pause()
      }
      const audio = new Audio(track.file)
      audio.onended = () => setPlaying(null)
      audio.play()
      audioRef.current = audio
      setPlaying(track.id)
    }
  }, [playing])

  useEffect(() => {
    return () => { audioRef.current?.pause() }
  }, [])

  return (
    <div className="track-list">
      {tracks.map((track) => {
        const isPlaying = playing === track.id
        return (
          <button
            key={track.id}
            className={`track-item ${isPlaying ? 'track-item--playing' : ''}`}
            style={isPlaying ? { borderColor: `${accent}55`, color: accent } : {}}
            onClick={() => handleTrack(track)}
          >
            <span className="track-icon">{isPlaying ? '■' : '▶'}</span>
            <span className="track-title">{track.title}</span>
          </button>
        )
      })}
    </div>
  )
}

function QuizPage({ page, onNavigate }) {
  const [visible, setVisible] = useState(false)
  const [contentVisible, setContentVisible] = useState(false)

  useEffect(() => {
    setVisible(false)
    setContentVisible(false)

    const showTimer = requestAnimationFrame(() => setVisible(true))
    const contentTimer = setTimeout(() => setContentVisible(true), page.type === 'intro' ? 1500 : 800)

    return () => {
      cancelAnimationFrame(showTimer)
      clearTimeout(contentTimer)
    }
  }, [page.id])

  const handleClick = useCallback((goTo) => {
    setVisible(false)
    setContentVisible(false)
    setTimeout(() => onNavigate(goTo), 400)
  }, [onNavigate])

  return (
    <div className={`quiz-page ${visible ? 'visible' : ''}`}>
      <ImagePlaceholder image={page.image} type={page.type} pageId={page.id} />

      <div className={`quiz-content ${contentVisible ? 'visible' : ''}`}>
        <p className={`quiz-text ${page.type === 'finish' ? 'quiz-text--finish' : ''}`}>
          {page.text}
        </p>

        {page.description && (
          <p className="quiz-description">{page.description}</p>
        )}

        {page.tracks && page.tracks.length > 0 && (
          <TrackList tracks={page.tracks} accent={page.image.accent} />
        )}

        <div className="quiz-buttons">
          {page.type === 'finish' && <ShareButton page={page} />}
          {page.buttons.map((btn) => btn.href ? (
            <React.Fragment key={btn.id}>
              <span className="quiz-btn-or">или</span>
              <a
                className="quiz-btn quiz-btn--vk"
                href={btn.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {btn.text}
              </a>
            </React.Fragment>
          ) : (
            <button
              key={btn.id}
              className={`quiz-btn ${page.type === 'intro' ? 'quiz-btn--intro' : ''} ${page.type === 'finish' ? 'quiz-btn--restart' : ''}`}
              onClick={() => handleClick(btn.goTo)}
            >
              {btn.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function App() {
  const [currentPageId, setCurrentPageId] = useState(quizConfig.startPage)
  const currentPage = quizConfig.pages[currentPageId]

  const handleNavigate = useCallback((pageId) => {
    setCurrentPageId(pageId)
  }, [])

  if (!currentPage) {
    return <div className="quiz-error">Страница не найдена: {currentPageId}</div>
  }

  return (
    <div className="quiz-app">
      <QuizPage
        key={currentPageId}
        page={currentPage}
        onNavigate={handleNavigate}
      />
    </div>
  )
}

export default App
