<script setup>
import { watchEffect } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useSessionStore } from '../stores/session'
import SwiftAccounts from '../components/SwiftAccounts.vue'

const router = useRouter()
const route = useRoute()
const session = useSessionStore()
watchEffect(() => {
    if (session.sessionState === 'loggedIn' && route.path === '/') {
        router.replace('/dashboard')
    }
})
</script>

<template>
    <SwiftAccounts v-if="route.path !== '/' || session.sessionState !== 'loggedIn'" />
</template>
