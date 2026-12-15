import { Link, Outlet, useLocation } from 'react-router-dom'
import TemaBryter from './TemaBryter.tsx'

export default function Layout() {
  // Forsiden har navnet som hovedoverskrift, så den trenger ikke logoen i tillegg
  const erForside = useLocation().pathname === '/'
  return (
    <>
      <header className={'site-header' + (erForside ? ' forside' : '')}>
        {!erForside && (
          <Link to="/" className="logo">
            Matteland
          </Link>
        )}
        <TemaBryter />
      </header>
      <main className="site-main">
        <Outlet />
      </main>
    </>
  )
}
