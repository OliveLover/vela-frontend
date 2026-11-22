import ImageExtension from '@tiptap/extension-image'
import PlaceholderExtension from '@tiptap/extension-placeholder'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useRef } from 'react'
import {
  MdFormatBold,
  MdFormatItalic,
  MdFormatListBulleted,
  MdFormatListNumbered,
  MdImage,
  MdTitle,
} from 'react-icons/md'
import styles from './RichTextEditor.module.css'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  // 이미지 버튼으로 고른 파일을 업로드하고, 본문에 바로 끼워 넣을 수 있는 절대 URL을 돌려줌 —
  // 어느 기능(공지사항 등)이 쓰느냐에 따라 업로드 엔드포인트가 다르므로 호출부가 주입함
  onUploadImage: (file: File) => Promise<string>
}

// Tiptap 기반 WYSIWYG 리치 텍스트 에디터(굵게/기울임/제목/목록/이미지) — 저장 형식은 HTML 문자열
export default function RichTextEditor({ value, onChange, placeholder, onUploadImage }: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      ImageExtension.configure({
        HTMLAttributes: { class: styles.image },
      }),
      PlaceholderExtension.configure({
        placeholder: placeholder ?? '',
      }),
    ],
    content: value,
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
    editorProps: {
      attributes: {
        class: styles.editorContent,
      },
      // 이미지 버튼 없이도 파일을 그냥 에디터 위에 드래그&드롭하거나 클립보드에서 붙여넣기
      // 해도 똑같이 업로드되게 함 — 막아두지 않으면 브라우저가 드롭 이벤트를 가로채서
      // 그 이미지 파일을 새 탭처럼 그냥 열어버림(2026-11-22)
      handleDrop: (view, event) => {
        const file = Array.from(event.dataTransfer?.files ?? []).find((f) => f.type.startsWith('image/'))
        if (!file) return false
        event.preventDefault()
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })
        onUploadImage(file).then((url) => {
          const node = view.state.schema.nodes.image.create({ src: url })
          const pos = coords?.pos ?? view.state.selection.from
          view.dispatch(view.state.tr.insert(pos, node))
        })
        return true
      },
      handlePaste: (view, event) => {
        const file = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'))
        if (!file) return false
        event.preventDefault()
        onUploadImage(file).then((url) => {
          const node = view.state.schema.nodes.image.create({ src: url })
          view.dispatch(view.state.tr.replaceSelectionWith(node))
        })
        return true
      },
    },
  })

  // 외부(모달 재오픈 등)에서 value가 바뀌었는데 에디터 내용이 그대로면(= 이 에디터가 만든 변경이
  // 아니라 폼 자체가 리셋된 경우) 동기화 — 매 타이핑마다 getHTML()과 비교하는 비용을 피하려고
  // "현재 에디터 내용과 다를 때만" 조건부로 setContent함
  useEffect(() => {
    if (!editor) return
    if (editor.getHTML() !== value) {
      editor.commands.setContent(value)
    }
  }, [value, editor])

  const handleImageButtonClick = () => fileInputRef.current?.click()

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !editor) return

    const imageUrl = await onUploadImage(file)
    editor.chain().focus().setImage({ src: imageUrl }).run()
  }

  if (!editor) return null

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <button
          type="button"
          className={`${styles.toolBtn} ${editor.isActive('bold') ? styles.toolBtnActive : ''}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="굵게"
        >
          <MdFormatBold size={18} />
        </button>
        <button
          type="button"
          className={`${styles.toolBtn} ${editor.isActive('italic') ? styles.toolBtnActive : ''}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="기울임"
        >
          <MdFormatItalic size={18} />
        </button>
        <button
          type="button"
          className={`${styles.toolBtn} ${editor.isActive('heading', { level: 2 }) ? styles.toolBtnActive : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="제목"
        >
          <MdTitle size={18} />
        </button>
        <button
          type="button"
          className={`${styles.toolBtn} ${editor.isActive('bulletList') ? styles.toolBtnActive : ''}`}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="글머리 목록"
        >
          <MdFormatListBulleted size={18} />
        </button>
        <button
          type="button"
          className={`${styles.toolBtn} ${editor.isActive('orderedList') ? styles.toolBtnActive : ''}`}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="번호 목록"
        >
          <MdFormatListNumbered size={18} />
        </button>
        <span className={styles.toolbarDivider} />
        <button type="button" className={styles.toolBtn} onClick={handleImageButtonClick} title="이미지 추가">
          <MdImage size={18} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className={styles.hiddenFileInput}
          onChange={handleFileChange}
        />
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
