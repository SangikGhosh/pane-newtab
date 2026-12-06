import { m } from 'motion/react'
import { spring } from '../../design/motion'

export function PageDots({ pages, page, onSelect }: { pages: number; page: number; onSelect: (page: number) => void }) {
  return (
    <nav className="page-dots" aria-label="Pages">
      {Array.from({ length: pages }, (_, index) => (
        <button
          key={index}
          type="button"
          className="page-dot"
          aria-label={`Page ${index + 1}`}
          aria-current={index === page ? 'page' : undefined}
          onClick={() => onSelect(index)}
        >
          <m.span className="page-dot-fill" animate={{ scale: index === page ? 1 : 0.62, opacity: index === page ? 1 : 0.5 }} transition={spring.snappy} />
        </button>
      ))}
    </nav>
  )
}
