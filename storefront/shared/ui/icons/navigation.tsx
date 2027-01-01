import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export function ArrowLeftMobile(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      fill="none"
      viewBox="0 0 60 60"
      {...props}
    >
      <g clipPath="url(#clip0_1487_4731)">
        <path
          fill="#000"
          fillOpacity="0.3"
          d="M29.996 60.009C13.425 60.009-.01 46.575-.01 30.004-.009 13.434 13.425 0 29.996 0 46.566 0 60 13.433 60 30.004S46.567 60.01 29.996 60.01z"
        ></path>
        <path
          stroke="#fff"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
          d="M33.75 17.5L21.244 30.006 33.75 42.504"
        ></path>
      </g>
      <defs>
        <clipPath id="clip0_1487_4731">
          <path
            fill="#fff"
            d="M0 0H60V60H0z"
            transform="matrix(-1 0 0 1 60 0)"
          ></path>
        </clipPath>
      </defs>
    </svg>
  );
}

export function ArrowRightMobile(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="21"
      height="35"
      fill="none"
      viewBox="0 0 21 35"
      {...props}
    >
      <path
        stroke="#000"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.8"
        strokeWidth="5"
        d="M2.75 32.5l15.005-15.005L2.75 2.5"
      ></path>
    </svg>
  );
}

export function LocationMapMobile(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="80"
      height="80"
      fill="none"
      viewBox="0 0 80 80"
      {...props}
    >
      <g>
        <path
          fill="#DD1A32"
          d="M38.109 74v-5.481c-7.44-.714-13.56-3.47-18.36-8.27-4.798-4.798-7.555-10.918-8.268-18.358H6v-3.782h5.48c.714-7.44 3.47-13.56 8.27-18.36 4.799-4.798 10.919-7.56 18.359-8.287V6h3.782v5.449c7.44.735 13.56 3.502 18.359 8.3 4.799 4.8 7.562 10.92 8.288 18.36H74v3.782H68.55c-.735 7.44-3.502 13.56-8.301 18.359-4.8 4.799-10.919 7.555-18.36 8.269v5.48H38.11zm1.89-9.212c6.817 0 12.652-2.427 17.507-7.282 4.855-4.855 7.282-10.69 7.282-17.506 0-6.816-2.427-12.652-7.282-17.507-4.855-4.854-10.69-7.282-17.506-7.282-6.816 0-12.652 2.428-17.507 7.282-4.854 4.855-7.282 10.69-7.282 17.507 0 6.816 2.428 12.651 7.282 17.506 4.855 4.855 10.69 7.282 17.507 7.282zm0-13.73c-3.084 0-5.698-1.072-7.841-3.216-2.144-2.144-3.216-4.758-3.216-7.842 0-3.085 1.072-5.699 3.216-7.842 2.143-2.144 4.757-3.216 7.842-3.216 3.084 0 5.698 1.072 7.842 3.216 2.144 2.143 3.215 4.757 3.215 7.842 0 3.084-1.071 5.698-3.215 7.842-2.144 2.144-4.758 3.215-7.842 3.215zm-.002-3.783c2.049 0 3.774-.7 5.176-2.1 1.402-1.4 2.102-3.124 2.102-5.173 0-2.048-.7-3.774-2.1-5.175-1.4-1.402-3.124-2.103-5.173-2.103-2.048 0-3.774.7-5.175 2.1-1.402 1.4-2.103 3.125-2.103 5.173 0 2.049.7 3.774 2.1 5.176 1.4 1.401 3.125 2.102 5.173 2.102z"
        ></path>
      </g>
    </svg>
  );
}

export function MapPointIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="40"
      height="53"
      fill="none"
      viewBox="0 0 42 53"
      {...props}
    >
      <g clipPath="url(#clip0_819_6056)">
        <path
          fill="#000"
          fillOpacity="0.2"
          d="M40 20C40 8.957 31.043 0 20 0S0 8.957 0 20c0 15.236 20 32.825 20 32.825S40 33.768 40 20z"
        ></path>
        <path
          fill="#fff"
          d="M20.002 28.91c5.52 0 9.994-4.474 9.994-9.994s-4.474-9.994-9.994-9.994-9.994 4.474-9.994 9.994 4.474 9.994 9.994 9.994z"
        ></path>
      </g>
      <defs>
        <clipPath id="clip0_819_6056">
          <path stroke="#fff" d="M0 0H40V52.825H0z"></path>
        </clipPath>
      </defs>
    </svg>
  );
}

export function VectorRightMobile(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="21"
      height="34"
      fill="none"
      viewBox="0 0 21 34"
      {...props}
    >
      <g clipPath="url(#clip0_2328_1186)">
        <path
          stroke="#000"
          strokeLinecap="round"
          strokeMiterlimit="10"
          strokeOpacity="0.5"
          strokeWidth="6"
          d="M2.049 1.624l15.145 15.145L2.049 31.914"
        ></path>
      </g>
      <defs>
        <clipPath id="clip0_2328_1186">
          <path
            fill="#fff"
            d="M0 0H33.527V20H0z"
            transform="rotate(-90 16.98 16.55)"
          ></path>
        </clipPath>
      </defs>
    </svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      fill="none"
      viewBox="0 0 60 60"
      {...props}
    >
      <g>
        <path
          fill="#000"
          fillOpacity="0.5"
          d="M30 60c16.569 0 30-13.431 30-30C60 13.431 46.569 0 30 0 13.431 0 0 13.431 0 30c0 16.569 13.431 30 30 30z"
        ></path>
        <path
          stroke="#fff"
          strokeLinecap="round"
          strokeMiterlimit="10"
          strokeWidth="3"
          d="M17.496 42.5l25-25"
        ></path>
        <path
          stroke="#fff"
          strokeLinecap="round"
          strokeMiterlimit="10"
          strokeWidth="3"
          d="M42.496 42.5l-25-25"
        ></path>
      </g>
    </svg>
  );
}

// export function BurgerIcon(props: IconProps) {
//   return (
//     <svg
//       xmlns="http://www.w3.org/2000/svg"
//       width="30"
//       height="23"
//       fill="none"
//       viewBox="0 0 30 23"
//       className="BurgerIcon"
//       {...props}
//     >
//       <path
//         stroke="#B1B1B1"
//         strokeLinecap="round"
//         strokeWidth="3"
//         d="M1.5 1.5L28.5 1.5"
//       ></path>
//       <path
//         stroke="#B1B1B1"
//         strokeLinecap="round"
//         strokeWidth="3"
//         d="M1.5 11.5L28.5 11.5"
//       ></path>
//       <path
//         stroke="#B1B1B1"
//         strokeLinecap="round"
//         strokeWidth="3"
//         d="M1.5 21.5L28.5 21.5"
//       ></path>
//     </svg>
//   );
// }

export function VectorDownMobile(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="80"
      height="80"
      fill="none"
      viewBox="0 0 80 81"
      {...props}
    >
      <g>
        <path
          stroke="#000"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.8"
          strokeWidth="6"
          d="M56.668 35.992L39.993 52.667 23.33 35.992"
        ></path>
      </g>
    </svg>
  );
}

export function VerticalVector(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="800"
      height="800"
      fill="none"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        fill="#000"
        d="M14 5a2 2 0 11-4 0 2 2 0 014 0zM14 12a2 2 0 11-4 0 2 2 0 014 0zM12 21a2 2 0 100-4 2 2 0 000 4z"
      ></path>
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      fill="none"
      viewBox="0 0 60 60"
    >
      <g clipPath="url(#clip0_819_6802)">
        <path
          fill="#000"
          fillOpacity="0.5"
          d="M19.608 44.684l10.377-10.377 10.378 10.377 4.321-4.321-10.377-10.378 10.377-10.377-4.321-4.321-10.378 10.377-10.377-10.377-4.321 4.321 10.377 10.377-10.377 10.378 4.321 4.321zm10.377 15.287c-4.174 0-8.055-.794-11.7-2.352-3.645-1.558-6.82-3.704-9.525-6.409-2.704-2.704-4.82-5.88-6.408-9.525C.764 38.04 0 34.13 0 29.985s.794-8.055 2.352-11.7C3.91 14.64 6.056 11.465 8.76 8.76c2.705-2.704 5.88-4.82 9.525-6.408C21.93.764 25.84 0 29.985 0s8.055.794 11.7 2.352c3.646 1.558 6.82 3.704 9.525 6.408 2.705 2.705 4.821 5.88 6.409 9.525 1.587 3.645 2.352 7.555 2.352 11.7 0 4.175-.794 8.055-2.352 11.7-1.558 3.646-3.704 6.82-6.409 9.525-2.704 2.705-5.88 4.821-9.525 6.409-3.645 1.587-7.555 2.352-11.7 2.352zm0-6.703c6.526 0 12.024-2.264 16.551-6.761 4.498-4.498 6.761-10.025 6.761-16.551 0-6.526-2.263-12.024-6.761-16.55-4.498-4.499-10.025-6.762-16.55-6.762-6.527 0-12.024 2.263-16.551 6.761-4.498 4.498-6.762 10.025-6.762 16.55 0 6.527 2.264 12.024 6.762 16.552 4.497 4.497 10.024 6.761 16.55 6.761z"
        ></path>
      </g>
      <defs>
        <clipPath id="clip0_819_6802">
          <path fill="#fff" d="M0 0H60V60H0z"></path>
        </clipPath>
      </defs>
    </svg>
  );
}
