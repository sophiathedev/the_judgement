'use client'

import { useState, useRef, useEffect, type RefObject, type KeyboardEvent } from 'react'
import { searchHashtags, type ApiHashtag } from '@/lib/api'

function getHashtagPrefix(text: string, cursorPos: number): string | null {
  const before = text.slice(0, cursorPos)
  const m = before.match(/(?:^|\s)#(\w*)$/)
  return m ? m[1] : null
}

function getCaretCoordinates(
  el: HTMLTextAreaElement,
  position: number,
): { top: number; left: number; lineHeight: number } {
  const computed = window.getComputedStyle(el)
  const lineHeight = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.5

  const mirror = document.createElement('div')
  const copyProps = [
    'boxSizing', 'width',
    'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
    'fontStyle', 'fontVariant', 'fontWeight', 'fontSize', 'fontFamily',
    'lineHeight', 'textAlign', 'textTransform', 'textIndent',
    'letterSpacing', 'wordSpacing',
  ]
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    whiteSpace: 'pre-wrap',
    wordWrap: 'break-word',
    overflow: 'hidden',
  })
  copyProps.forEach(p => {
    ;(mirror.style as unknown as Record<string, string>)[p] = (computed as unknown as Record<string, string>)[p]
  })

  document.body.appendChild(mirror)
  mirror.textContent = el.value.substring(0, position)
  const span = document.createElement('span')
  span.textContent = '​'
  mirror.appendChild(span)

  const top = span.offsetTop
  const left = span.offsetLeft
  document.body.removeChild(mirror)

  return { top, left, lineHeight }
}

interface Args {
  content: string
  setContent: (v: string) => void
  textareaRef: RefObject<HTMLTextAreaElement | null>
}

export function useHashtagAutocomplete({ content, setContent, textareaRef }: Args) {
  const [suggestions, setSuggestions] = useState<ApiHashtag[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [caretPos, setCaretPos] = useState<{ top: number; left: number } | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  function close() {
    setSuggestions([])
    setActiveIndex(0)
    setCaretPos(null)
  }

  function insertHashtag(name: string) {
    const ta = textareaRef.current
    if (!ta) return
    const cursorPos = ta.selectionStart ?? content.length
    const before = content.slice(0, cursorPos)
    const after = content.slice(cursorPos)
    const replaced = before.replace(/(?:^|(\s))#\w*$/, (_m, space) => (space ?? '') + `#${name} `)
    const newContent = replaced + after
    setContent(newContent)
    close()
    requestAnimationFrame(() => {
      ta.focus()
      ta.setSelectionRange(replaced.length, replaced.length)
    })
  }

  /**
   * Gọi từ textarea onChange — value, cursorPos đã có sẵn trong event.
   * Hook tự xử lý debounce + caret positioning.
   */
  function handleTextChange(value: string, cursor: number, target: HTMLTextAreaElement) {
    const prefix = getHashtagPrefix(value, cursor)

    if (prefix !== null) {
      setActiveIndex(0)
      const { top, left, lineHeight } = getCaretCoordinates(target, cursor)
      setCaretPos({
        top: target.offsetTop + top + lineHeight - target.scrollTop,
        left: target.offsetLeft + left,
      })

      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        searchHashtags(prefix)
          .then(setSuggestions)
          .catch(() => setSuggestions([]))
      }, 300)
    } else {
      close()
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }

  /**
   * Gọi từ textarea onKeyDown. Trả về true nếu hook đã consume phím (caller nên return).
   */
  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>): boolean {
    if (suggestions.length === 0) return false

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(i => Math.min(i + 1, suggestions.length - 1))
      return true
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(i => Math.max(i - 1, 0))
      return true
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      if (suggestions[activeIndex]) {
        e.preventDefault()
        insertHashtag(suggestions[activeIndex].name)
        return true
      }
    }
    if (e.key === 'Escape') {
      close()
      return true
    }
    return false
  }

  return {
    suggestions,
    activeIndex,
    caretPos,
    handleTextChange,
    handleKeyDown,
    insertHashtag,
    close,
  }
}
