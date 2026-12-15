import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Pause } from 'lucide-react';

export const CustomAudioPlayer = ({ src, isMine, durationHint }: { src: string; isMine: boolean; durationHint?: number }) => {
  const playerId = useId();
  const audioRef = useRef<HTMLAudioElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [resolvedSrc, setResolvedSrc] = useState<string>(src);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState<number>(durationHint && isFinite(durationHint) && durationHint > 0 ? durationHint : 0);
  const [currentTime, setCurrentTime] = useState<number>(0);

  useEffect(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setResolvedSrc(src);
    setIsPlaying(false);
    setIsLoadingAudio(false);
    setAudioError(null);
    setProgress(0);
    setCurrentTime(0);
    setDuration(durationHint && isFinite(durationHint) && durationHint > 0 ? durationHint : 0);

    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [src, durationHint]);

  useEffect(() => {
    const handleOtherPlayerStart = (event: Event) => {
      const activeId = (event as CustomEvent<string>).detail;
      if (activeId !== playerId && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };
    window.addEventListener('malluchat-audio-play', handleOtherPlayerStart);
    return () => window.removeEventListener('malluchat-audio-play', handleOtherPlayerStart);
  }, [playerId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    let probingInfinity = false;

    const updateDurationFromAudio = () => {
      const dur = audio.duration;
      if (dur && isFinite(dur) && dur > 0) {
        setDuration(dur);
        return true;
      }
      return false;
    };

    const updateProgress = () => {
      if (probingInfinity) return;
      setCurrentTime(audio.currentTime);
      const dur = (audio.duration && isFinite(audio.duration) && audio.duration > 0)
        ? audio.duration
        : duration;
      if (dur && isFinite(dur) && dur > 0) {
        if (audio.duration && isFinite(audio.duration)) setDuration(audio.duration);
        setProgress(Math.min(100, (audio.currentTime / dur) * 100));
      }
    };

    const handleLoadedMetadata = () => {
      if (updateDurationFromAudio()) return;
      // Workaround for Chromium WebM recordings reporting Infinity duration
      if (audio.duration === Infinity && audio.paused && audio.currentTime === 0) {
        probingInfinity = true;
        const finishProbe = () => {
          probingInfinity = false;
          updateDurationFromAudio();
          audio.currentTime = 0;
          setCurrentTime(0);
          setProgress(0);
        };
        audio.addEventListener('timeupdate', finishProbe, { once: true });
        try {
          audio.currentTime = 1e101;
        } catch {
          probingInfinity = false;
        }
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('durationchange', updateDurationFromAudio);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('pause', handlePause);

    if (audio.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('durationchange', updateDurationFromAudio);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('pause', handlePause);
    };
  }, [resolvedSrc, duration]);

  const loadBlobFallbackUrl = async (): Promise<string | null> => {
    if (!src || (!src.startsWith('http://') && !src.startsWith('https://'))) return null;
    if (objectUrlRef.current) return objectUrlRef.current;

    const res = await fetch(src);
    if (!res.ok) {
      throw new Error(res.status === 404 || res.status === 410 ? 'Voice note expired' : `HTTP ${res.status}`);
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      throw new Error('Voice note link unavailable');
    }
    let blob = await res.blob();
    if (!blob || blob.size === 0) {
      throw new Error('Empty voice note');
    }
    // Normalize generic/video MP4 MIME for broad HTMLAudioElement playback
    if (!blob.type || blob.type === 'application/octet-stream' || blob.type === 'video/mp4') {
      const lowerUrl = src.toLowerCase();
      const inferredMime = lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.m4a')
        ? 'audio/mp4'
        : lowerUrl.endsWith('.ogg')
          ? 'audio/ogg'
          : lowerUrl.endsWith('.aac')
            ? 'audio/aac'
            : lowerUrl.endsWith('.wav')
              ? 'audio/wav'
              : 'audio/webm';
      blob = new Blob([blob], { type: inferredMime });
    }
    const objUrl = URL.createObjectURL(blob);
    objectUrlRef.current = objUrl;
    setResolvedSrc(objUrl);
    return objUrl;
  };

  const togglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio || isLoadingAudio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    setAudioError(null);
    window.dispatchEvent(new CustomEvent('malluchat-audio-play', { detail: playerId }));

    try {
      await audio.play();
      setIsPlaying(true);
    } catch (primaryErr) {
      if (src.startsWith('http://') || src.startsWith('https://')) {
        setIsLoadingAudio(true);
        try {
          const blobUrl = await loadBlobFallbackUrl();
          if (!blobUrl || !audioRef.current) throw primaryErr;
          audioRef.current.src = blobUrl;
          audioRef.current.load();
          await audioRef.current.play();
          setIsPlaying(true);
        } catch (fallbackErr: any) {
          console.error("Audio playback error:", fallbackErr);
          setIsPlaying(false);
          setAudioError(fallbackErr?.message || 'Unable to play audio');
        } finally {
          setIsLoadingAudio(false);
        }
      } else {
        console.error("Audio playback error:", primaryErr);
        setIsPlaying(false);
        setAudioError('Audio format not supported on this device');
      }
    }
  };

  const effectiveDuration = (duration && isFinite(duration) && duration > 0)
    ? duration
    : ((audioRef.current?.duration && isFinite(audioRef.current.duration) && audioRef.current.duration > 0) ? audioRef.current.duration : 0);

  const seekByRatio = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || effectiveDuration <= 0) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    const newTime = clamped * effectiveDuration;
    try {
      if (isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = newTime;
      }
    } catch {
      // Ignore non-seekable streams before full load
    }
    setCurrentTime(newTime);
    setProgress(clamped * 100);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    seekByRatio((e.clientX - rect.left) / rect.width);
  };

  const handleSeekKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (effectiveDuration <= 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      seekByRatio((currentTime + 2) / effectiveDuration);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      seekByRatio((currentTime - 2) / effectiveDuration);
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time) || !isFinite(time) || time < 0) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const displayTime = isPlaying || currentTime > 0 ? currentTime : effectiveDuration;

  return (
    <div
      className={`audio-player-wrapper ${isMine ? 'audio-mine' : 'audio-theirs'}`}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <audio ref={audioRef} src={resolvedSrc} className="hidden-audio" preload="metadata" />
      <button
        type="button"
        className="play-btn"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
        disabled={isLoadingAudio}
      >
        {isLoadingAudio ? (
          <Loader2 size={16} className="spin" aria-hidden="true" />
        ) : isPlaying ? (
          <Pause size={17} fill="currentColor" aria-hidden="true" />
        ) : (
          <div style={{ width: '0', height: '0', borderStyle: 'solid', borderWidth: '6px 0 6px 10px', borderColor: 'transparent transparent transparent currentColor', marginLeft: '2px' }} aria-hidden="true"></div>
        )}
      </button>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div
          className="audio-progress"
          role="slider"
          tabIndex={0}
          aria-label="Seek voice message"
          aria-valuemin={0}
          aria-valuemax={Math.round(effectiveDuration)}
          aria-valuenow={Math.round(currentTime)}
          onClick={handleSeek}
          onKeyDown={handleSeekKeyDown}
        >
          <div className="audio-progress-bar" style={{ width: `${Math.min(100, Math.max(0, progress))}%`, transition: isPlaying ? 'width 0.1s linear' : 'none' }}></div>
        </div>
        {audioError && (
          <span style={{ fontSize: '0.68rem', color: 'var(--danger)', lineHeight: 1.2 }}>
            {audioError}
          </span>
        )}
      </div>
      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', minWidth: '35px', textAlign: 'right', fontFamily: 'monospace' }}>
        {formatTime(displayTime)}
      </span>
    </div>
  );
};
