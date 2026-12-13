type EnzoLogoProps = {
  className: string;
};

export function EnzoLogo({ className }: EnzoLogoProps) {
  return (
    <span className={`enzo-logo ${className}`} role="img" aria-label="Enzo CRM">
      <img className="enzo-logo-asset enzo-logo-light" src="/images/enzo-red-swoosh-logo.webp" width={540} height={156} alt="" draggable={false} />
      <img className="enzo-logo-asset enzo-logo-dark" src="/images/enzo-logo-dark.webp" width={540} height={153} alt="" draggable={false} />
    </span>
  );
}
