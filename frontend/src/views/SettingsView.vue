<script setup>
    import { ref, onMounted } from 'vue';
    import axios from 'axios'
    import { state } from '../state'

    const oldPassword=ref("")
    const newPassword=ref("")
    const passwordStatus=ref("")
    
    const username = ref("")
    const profileStatus = ref("")

    onMounted(() => {
        if (state.user) {
            username.value = state.user.username || ""
        }
    })

    async function updateProfile() {
        if (!state.user) return
        try {
            const { data } = await axios.patch(`/users/profile/${state.user.id}`, {
                username: username.value
            })
            profileStatus.value = "Profile updated"
            if (data.user) {
                state.user = { ...state.user, ...data.user }
            }
        } catch (err) {
            profileStatus.value = err.response?.data?.message || err.response?.data?.error || err.message
        }
    }

    async function changePassword(){
        try {
            await axios.patch('/users/password',{
                oldPassword:oldPassword.value,
                newPassword:newPassword.value,
            })
            passwordStatus.value="password updated"
            oldPassword.value=""
            newPassword.value=""
        }catch(err){
            passwordStatus.value = err.response?.data?.message || err.response?.data?.error || err.message

        }
    }
    
</script>

<template>
    <div class="panel">
        <h1>Settings</h1>
        
        <div class="section mb-8">
            <h2>Profile</h2>
            <form class="stack" @submit.prevent="updateProfile">
                <label class="label">Username
                    <input v-model="username" required/>
                </label>
                <div class="flex items-center gap-4">
                     <button class="btn" type="submit">Update Profile</button>
                     <div v-if="profileStatus" class="status inline">{{ profileStatus }}</div>
                </div>
            </form>
        </div>

        <div class="divider"></div>

        <div class="section">
            <h2>Change Password</h2>
            <form class="stack" @submit.prevent="changePassword">
                <label class="label">Current Password
                    <input v-model="oldPassword" type="password" required/>
                </label>
                <label class="label">New Password
                    <input v-model="newPassword" type="password" required/>
                </label>
                <button class="btn" type="submit">Update password</button>
            </form>
            <div v-if="passwordStatus" class="status">{{ passwordStatus }}</div>
        </div>

        
    </div>



</template>