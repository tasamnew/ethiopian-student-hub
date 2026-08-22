import { useState } from 'react'
import TextField from './TextField.jsx'
import { EyeIcon, EyeOffIcon } from '../icons.jsx'
import styles from './fields.module.css'

export default function PasswordField(props) {
  const [visible, setVisible] = useState(false)
  const ToggleIcon = visible ? EyeOffIcon : EyeIcon

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          className={styles.toggleBtn}
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          <ToggleIcon size={18} />
        </button>
      }
    />
  )
}
