import styles from './DeleteConfirmInput.module.css'

// 완성형 한글 음절의 받침(종성) 유무로 '을'/'를' 조사를 고른다. 한글이 아니면(영문/숫자 등) '를'로 취급.
function hasBatchim(word: string): boolean {
  const lastChar = word.trim().slice(-1)
  const code = lastChar.charCodeAt(0)
  if (code < 0xac00 || code > 0xd7a3) return false
  return (code - 0xac00) % 28 !== 0
}

interface DeleteConfirmInputProps {
  expected: string
  value: string
  onChange: (value: string) => void
}

export default function DeleteConfirmInput({ expected, value, onChange }: DeleteConfirmInputProps) {
  const particle = hasBatchim(expected) ? '을' : '를'

  return (
    <div className={styles.wrap}>
      <label className={styles.label}>
        확인을 위해 <strong className={styles.target}>'{expected}'</strong>{particle} 입력하세요
      </label>
      <input
        className={styles.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        autoFocus
      />
    </div>
  )
}
