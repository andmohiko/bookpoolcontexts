type Props = {
  className?: string
}

/** 「読了のC」ロゴ。パスと配色は public/favicon.svg の原本に準拠 */
const AppLogo = ({ className }: Props) => (
  <svg
    viewBox="0 0 512 512"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <rect width="512" height="512" rx="112" fill="#10131A" />
    <path
      fill="#E8EEF6"
      d="M376.95 137.73A184 184 0 1 0 149.62 418.46L183.42 354.89A112 112 0 1 1 321.8 184.01Z"
    />
    <path
      d="M232 372L300 432L462 214"
      fill="none"
      stroke="#10131A"
      strokeWidth="104"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M232 372L300 432L462 214"
      fill="none"
      stroke="#5EC8F8"
      strokeWidth="70"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

export default AppLogo
