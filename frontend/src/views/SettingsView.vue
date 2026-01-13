<script setup>
    import { ref } from 'vue';
    import axios from 'axios'
    

    const oldPassword=ref("")
    const newPassword=ref("")
    const status=ref("")

    async function changePassword(){
        try {
            await axios.patch('/users/password',{
                oldPassword:oldPassword.value,
                newPassword:newPassword.value,
            })
            status.value="password updated"
            oldPassword.value=""
            newPassword.value=""
        }catch(err){
            status.value = err.response?.data?.message || err.response?.data?.error || err.message

        }
    }
    
</script>

<template>
    <div class="panel">
        <h1>Settings</h1>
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
        <div v-if="status" class="status">{{ status }}</div>


        
    </div>



</template>