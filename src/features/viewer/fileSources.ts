import { useEffect, useRef } from 'react'

// Chrome's File Handling API ("Open with PDF Helper"); not in the DOM typings yet.
interface LaunchParams { files?: readonly { getFile(): Promise<File> }[] }
declare global {
  interface Window {
    launchQueue?: { setConsumer(consumer: (params: LaunchParams) => void): void }
  }
}

function useLatest<T>(value: T) {
  const ref = useRef(value)
  ref.current = value
  return ref
}

/** Opens the PDF she picked with "Open with PDF Helper" in the Files app. */
export function useLaunchQueue(onFile: (file: File) => void): void {
  const latest = useLatest(onFile)
  useEffect(() => {
    window.launchQueue?.setConsumer(async params => {
      const handle = params.files?.[0]
      if (handle) latest.current(await handle.getFile())
    })
  }, [latest])
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

/** A file dropped anywhere on the window is opened here, so Chrome never leaves the app to show it. */
export function useWindowDrop(onFile: (file: File) => void): void {
  const latest = useLatest(onFile)
  useEffect(() => {
    const onDragOver = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault() }
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      const file = e.dataTransfer?.files?.[0]
      if (file) latest.current(file)
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [latest])
}
