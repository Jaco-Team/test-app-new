import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export function IconArrowDown(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="14"
      fill="none"
      viewBox="0 0 24 14"
      {...props}
    >
      <path
        fill="#000"
        d="M23.348 2.146L12.01 13.484.652 2.146 2.283.516l9.727 9.707L21.718.515l1.63 1.631z"
      ></path>
    </svg>
  );
}

export function IconInfo(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      //width="48"
      //height="48"
      viewBox="0 -960 960 960"
      {...props}
    >
      <path d="M459.539-290.001h45.383V-520h-45.383v229.999zm20.443-293.998q11.518 0 19.383-7.566 7.865-7.565 7.865-19.049 0-11.95-7.847-19.898-7.848-7.948-19.365-7.948-11.902 0-19.575 7.948t-7.673 19.898q0 11.484 7.847 19.049 7.848 7.566 19.365 7.566zm.351 483.998q-78.955 0-147.897-29.92t-120.755-81.71q-51.814-51.791-81.747-120.777t-29.933-148.025q0-78.655 29.92-147.864t81.71-120.522q51.791-51.314 120.777-81.247t148.025-29.933q78.655 0 147.864 29.92t120.522 81.21q51.314 51.291 81.247 120.629 29.933 69.337 29.933 147.907 0 78.955-29.92 147.897t-81.21 120.571q-51.291 51.629-120.629 81.746-69.337 30.118-147.907 30.118zm.167-45.384q139.192 0 236.654-97.769 97.461-97.769 97.461-237.346 0-139.192-97.274-236.654Q620.067-814.615 480-814.615q-139.077 0-236.846 97.274T145.385-480q0 139.077 97.769 236.846T480.5-145.385zM480-480z"></path>
    </svg>
  );
}

export function IconInfoWhite() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 80 80">
      <circle cx="40" cy="40" r="36" stroke="#cccccc" strokeWidth="6"></circle>
      <path
        stroke="#cccccc"
        strokeLinecap="round"
        strokeWidth="6"
        d="M40 34L40 62"
      ></path>
      <circle cx="40" cy="22.667" r="4" fill="#cccccc"></circle>
    </svg>
  );
}

export function IconInfoRed() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 80 80">
      <circle
        cx="40"
        cy="40"
        r="36"
        fill="#ee8d99"
        fillOpacity="0.6"
        stroke="#DD1A32"
        strokeLinecap="round"
        strokeWidth="6"
      ></circle>
      <path
        stroke="#DD1A32"
        strokeLinecap="round"
        strokeWidth="6"
        d="M40 34L40 62"
      ></path>
      <circle cx="40" cy="22.666" r="4" fill="#DD1A32"></circle>
    </svg>
  );
}

// export function IconClose(props: IconProps) {
//   return (
//     <svg
//       style={props.style ? props.style : null}
//       xmlns="http://www.w3.org/2000/svg"
//       viewBox="0 0 64 64"
//     >
//       <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
//         <path
//           d="M16 8L8 16M8.00001 8L16 16"
//           stroke="#fff"
//           strokeWidth="1"
//           strokeLinecap="round"
//           strokeLinejoin="round"
//         ></path>
//       </svg>
//     </svg>
//   );
// }

export function IconInfoWhiteMobile(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="100"
      height="100"
      fill="none"
      viewBox="0 0 100 100"
      {...props}
    >
      <g>
        <path
          fill="#000"
          fillOpacity="0.2"
          d="M47.87 69.789h4.727V45.83H47.87v23.958zM50 39.164c.8 0 1.472-.263 2.018-.788.547-.525.82-1.187.82-1.984 0-.83-.273-1.521-.818-2.073-.545-.552-1.217-.828-2.017-.828-.827 0-1.506.276-2.039.828-.533.552-.8 1.243-.8 2.073 0 .797.273 1.459.818 1.984.545.525 1.218.788 2.017.788zm.036 50.416c-5.483 0-10.618-1.038-15.406-3.116-4.788-2.078-8.98-4.915-12.579-8.512-3.598-3.596-6.436-7.79-8.515-12.58-2.079-4.791-3.118-9.931-3.118-15.42 0-5.462 1.039-10.596 3.117-15.402 2.077-4.806 4.915-8.991 8.511-12.555 3.597-3.563 7.79-6.384 12.581-8.463 4.79-2.079 9.93-3.118 15.42-3.118 5.462 0 10.596 1.039 15.402 3.117 4.806 2.077 8.99 4.897 12.554 8.46 3.564 3.561 6.385 7.75 8.463 12.565 2.08 4.815 3.118 9.95 3.118 15.407 0 5.483-1.038 10.618-3.116 15.405-2.078 4.788-4.898 8.975-8.46 12.56-3.561 3.585-7.75 6.424-12.565 8.515-4.815 2.092-9.95 3.138-15.407 3.138zm.017-4.727c9.666 0 17.884-3.395 24.652-10.184 6.768-6.79 10.152-15.03 10.152-24.724 0-9.666-3.378-17.883-10.133-24.651-6.755-6.768-14.996-10.152-24.723-10.152-9.658 0-17.882 3.377-24.671 10.132-6.79 6.755-10.184 14.996-10.184 24.723 0 9.658 3.394 17.882 10.184 24.672 6.79 6.79 15.03 10.184 24.723 10.184z"
        ></path>
      </g>
    </svg>
  );
}

export function FunnelOutline(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M3 4h18l-7 8v7l-4 2v-9L3 4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Filter(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="35"
      height="35"
      fill="none"
      viewBox="0 0 35 35"
      {...props}
    >
      <path
        fill="#DA1A32"
        fillOpacity="1"
        fillRule="evenodd"
        d="M15.52 35V24.53h2.27v4.11H35v2.28H17.79V35h-2.27zM0 30.92v-2.28h11.25v2.28H0zm8.98-8.21v-4.08H0v-2.27h8.98v-4.14h2.27v10.49H8.98zm6.54-4.08v-2.27H35v2.27H15.52zm8.22-8.19V0h2.27v4.07H35v2.28h-8.99v4.09h-2.27zM0 6.35V4.07h19.47v2.28H0z"
      ></path>
    </svg>
  );
}

export function Close(props: IconProps) {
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

export function ArrowIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      fill="none"
      viewBox="0 0 60 60"
      {...props}
    >
      <g clipPath="url(#clip0_818_442)">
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
          d="M33.754 17.5L21.248 30.006l12.506 12.498"
        ></path>
      </g>
      <defs>
        <clipPath id="clip0_818_442">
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

export function NextIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      fill="none"
      viewBox="0 0 62 60"
      {...props}
    >
      <g clipPath="url(#clip0_818_439)">
        <path
          fill="#000"
          fillOpacity="0.3"
          d="M30.004 60.009c16.571 0 30.005-13.434 30.005-30.005C60.009 13.434 46.575 0 30.004 0 13.434 0 0 13.433 0 30.004S13.433 60.01 30.004 60.01z"
        ></path>
        <path
          stroke="#fff"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
          d="M26.246 17.5l12.506 12.506-12.506 12.498"
        ></path>
      </g>
      <defs>
        <clipPath id="clip0_818_439">
          <path fill="#fff" d="M0 0H60V60H0z"></path>
        </clipPath>
      </defs>
    </svg>
  );
}

export function Search(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="48"
      height="48"
      fill="none"
      viewBox="0 0 48 48"
      {...props}
    >
      <defs>
        <clipPath id="clip5298_3333">
          <path fill="#fff" fillOpacity="0" d="M0 0H48V48H0z"></path>
        </clipPath>
      </defs>
      <path fill="#FFF" fillOpacity="0" d="M0 0H48V48H0z"></path>
      <g clipPath="url(#clip5298_3333)">
        <path
          fill="#000"
          fillOpacity="0.2"
          fillRule="evenodd"
          d="M39.08 41.14L26.52 28.58c-1 .83-2.15 1.48-3.45 1.94-1.3.47-2.65.7-4.04.7-3.41 0-6.31-1.18-8.68-3.55C7.99 25.31 6.8 22.41 6.8 19c0-3.43 1.19-6.32 3.55-8.68 2.37-2.37 5.26-3.56 8.68-3.56s6.31 1.19 8.68 3.56c2.37 2.36 3.55 5.25 3.55 8.68 0 1.42-.23 2.78-.71 4.08a11.7 11.7 0 01-1.92 3.4l12.56 12.55-2.11 2.11zM19.03 28.22c2.58 0 4.76-.89 6.55-2.68s2.68-3.97 2.68-6.54c0-2.58-.89-4.77-2.68-6.56s-3.97-2.68-6.55-2.68c-2.57 0-4.75.89-6.54 2.68S9.8 16.42 9.8 19c0 2.57.9 4.75 2.69 6.54s3.97 2.68 6.54 2.68z"
        ></path>
      </g>
    </svg>
  );
}

export function LoupeMobile(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="58"
      height="58"
      fill="none"
      viewBox="0 0 58 58"
      {...props}
    >
      <path
        fill="#DD1A32"
        d="M54.882 57.538L33.254 35.91c-1.658 1.467-3.592 2.598-5.8 3.392a20.128 20.128 0 01-6.86 1.191c-5.66 0-10.45-1.959-14.37-5.876C2.304 30.7.344 25.95.344 20.367c0-5.582 1.958-10.334 5.876-14.255C10.137 2.19 14.893.23 20.488.23c5.595 0 10.352 1.96 14.271 5.878 3.92 3.919 5.88 8.67 5.88 14.255 0 2.335-.4 4.608-1.2 6.82a19.572 19.572 0 01-3.467 6.009l21.68 21.545-2.77 2.801zm-34.34-20.827c4.553 0 8.41-1.586 11.572-4.76 3.162-3.172 4.742-7.036 4.742-11.59 0-4.553-1.58-8.416-4.742-11.589-3.161-3.173-7.018-4.76-11.572-4.76-4.581 0-8.463 1.587-11.644 4.76-3.182 3.173-4.772 7.036-4.772 11.59 0 4.553 1.59 8.417 4.772 11.59 3.181 3.173 7.063 4.76 11.644 4.76z"
      ></path>
    </svg>
  );
}
