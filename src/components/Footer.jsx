import { Link } from "react-router-dom";
import logo from "../../All_Section_logo.png";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-white/10 bg-[#090C4D] text-white">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="Tripti logo" className="h-14 w-20 object-contain" />
          </Link>
          <p className="mt-3 max-w-xs text-sm text-white/70">
            A complete food delivery demo built with React, PHP and MySQL on
            XAMPP.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">Customers</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li>
              <Link to="/" className="hover:text-orange-300">
                Browse menu
              </Link>
            </li>
            <li>
              <Link to="/cart" className="hover:text-orange-300">
                Your cart
              </Link>
            </li>
            <li>
              <Link to="/my-orders" className="hover:text-orange-300">
                My orders
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">Partners</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li>
              <Link to="/restaurant/signup" className="hover:text-orange-300">
                Register a restaurant
              </Link>
            </li>
            <li>
              <Link to="/restaurant/login" className="hover:text-orange-300">
                Restaurant login
              </Link>
            </li>
            <li>
              <Link to="/rider/signup" className="hover:text-orange-300">
                Become a rider
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">Good to know</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li>Cash on Delivery and demo online payments</li>
            <li>Delivery fee BDT 50</li>
            <li>Mirpur, Bangladesh</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4">
        <div className="container-page flex flex-col items-center justify-between gap-2 text-xs text-white/50 sm:flex-row">
          {/* <span>
            © {new Date().getFullYear()} developer Information- Md Shahariar
            Khan
          </span> */}
          <span>Developer Information- Md Shahariar Khan</span>

          <span>React · Vite · Tailwind CSS · PHP · MySQL</span>
        </div>
      </div>
    </footer>
  );
}
