interface ImagePlaceholderProps {
  width?: number
  height?: number
  className?: string
  alt?: string
}

export default function ImagePlaceholder({
  width = 800,
  height = 600,
  className = '',
  alt = 'Image placeholder',
}: ImagePlaceholderProps) {
  return (
    <div
      className={`bg-base-lightgray flex items-center justify-center ${className}`}
      style={{ width, height }}
      aria-label={alt}
    >
      <div className="text-base-slate text-sm">Image</div>
    </div>
  )
}

