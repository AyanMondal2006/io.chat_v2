import { Link } from "react-router";

const sizes = {
  sm: ["size-8", "text-xl"],
  md: ["size-9", "text-2xl"],
  lg: ["size-12", "text-3xl"],
};

export function BrandIcon({ className = "size-9" }) {
  return (
    <img
      className={`shrink-0 ${className}`}
      src="/favicon.svg"
      width="64"
      height="64"
      alt=""
    />
  );
}

export default function BrandLogo({
  size = "md",
  collapsed = false,
  to = "/",
  withLink = true,
  className = "",
}) {
  const [icon, text] = sizes[size] || sizes.md;
  const mark = (
    <>
      <BrandIcon className={icon} />
      {!collapsed && (
        <span
          className={`font-bold leading-none tracking-[-.055em] text-base-content ${text}`}
        >
          io<span className="text-[#ea783f]">.</span>chat
        </span>
      )}
    </>
  );
  const classes = `inline-flex items-center gap-2.5 rounded-lg ${className}`;
  return withLink ? (
    <Link className={classes} to={to} aria-label="io.chat home">
      {mark}
    </Link>
  ) : (
    <span className={classes}>{mark}</span>
  );
}
