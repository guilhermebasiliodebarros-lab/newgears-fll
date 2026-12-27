import { useId } from 'react';

const LogoNewGears = () => {
  const instance = useId().replace(/:/g, "");
  return (
  <svg 
    viewBox="0 0 1883 1717" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg" 
    className="w-full h-full ng-brand-logo"
  >
    <path d="M1319.52 0H484.578L643.201 261.487H1461.22L1049.61 979.258L1183.56 1212.84L1599.3 487.874L1319.52 0Z" fill={`url(#${instance}-logo0)`}/>
    <path d="M139.887 852.111L557.36 1580.11L702.975 1311.06L293.964 597.82L1117.18 597.82L1251.13 364.237L419.661 364.237L139.887 852.111Z" fill={`url(#${instance}-logo1)`}/>
    <path d="M1465.53 1473.06L1883 745.067L1578.76 752.627L1169.75 1465.87L758.142 748.096L490.244 748.096L905.979 1473.06L1465.53 1473.06Z" fill={`url(#${instance}-logo2)`}/>
    <defs>
      <linearGradient id={`${instance}-logo0`} x1="548.556" y1="535.528" x2="1568.11" y2="544.977" gradientUnits="userSpaceOnUse">
        <stop stopColor="var(--ng-logo-start, #1b418c)"/>
        <stop offset="0.315399" stopColor="var(--ng-logo-mid, #1b418c)"/>
        <stop offset="0.75" stopColor="var(--ng-logo-deep, #1b418c)"/>
        <stop offset="1" stopColor="var(--ng-logo-end, #1b418c)"/>
      </linearGradient>
      <linearGradient id={`${instance}-logo1`} x1="986.023" y1="1256.56" x2="479.319" y2="365.754" gradientUnits="userSpaceOnUse">
        <stop stopColor="var(--ng-logo-start, #1b418c)"/>
        <stop offset="0.315399" stopColor="var(--ng-logo-mid, #1b418c)"/>
        <stop offset="0.75" stopColor="var(--ng-logo-deep, #1b418c)"/>
        <stop offset="1" stopColor="var(--ng-logo-end, #1b418c)"/>
      </linearGradient>
      <linearGradient id={`${instance}-logo2`} x1="1390.36" y1="533.085" x2="867.125" y2="1414.15" gradientUnits="userSpaceOnUse">
        <stop stopColor="var(--ng-logo-start, #1b418c)"/>
        <stop offset="0.315399" stopColor="var(--ng-logo-mid, #1b418c)"/>
        <stop offset="0.75" stopColor="var(--ng-logo-deep, #1b418c)"/>
        <stop offset="1" stopColor="var(--ng-logo-end, #1b418c)"/>
      </linearGradient>
    </defs>
  </svg>
);
};
export default LogoNewGears;
