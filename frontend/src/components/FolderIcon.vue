<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      d="M3 6.5C3 5.12 4.12 4 5.5 4H9.38C10.04 4 10.67 4.26 11.14 4.73L12.41 6H18.5C19.88 6 21 7.12 21 8.5V17.5C21 18.88 19.88 20 18.5 20H5.5C4.12 20 3 18.88 3 17.5V6.5Z"
      fill="#DBEAFE"
      stroke="#2563EB"
      stroke-width="1.6"
      stroke-linejoin="round"
    />
    <path
      d="M3 9.5H21"
      stroke="#93C5FD"
      stroke-width="1.2"
    />
  </svg>
</template>

<script setup>
defineProps({
  size: { type: Number, default: 22 }
})
</script>
