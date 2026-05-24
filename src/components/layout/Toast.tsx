import { useToastStore } from '../../store/toastStore.ts'
import {
  MdClose,
  MdCheckCircle,
  MdError,
  MdWarning,
  MdInfo,
} from 'react-icons/md'
import styles from './Toast.module.css'

const iconMap = {
  success: <MdCheckCircle size={18} />,
  error: <MdError size={18} />,
  warning: <MdWarning size={18} />,
  info: <MdInfo size={18} />,
}

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore()

  return (
    <div className={styles.container}>
      {toasts.map((toast) => (
        <div key={toast.id} className={`${styles.toast} ${styles[toast.type]}`}>
          <span className={styles.icon}>{iconMap[toast.type]}</span>
          <span className={styles.message}>{toast.message}</span>
          <button
            className={styles.closeBtn}
            onClick={() => removeToast(toast.id)}
          >
            <MdClose size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}
