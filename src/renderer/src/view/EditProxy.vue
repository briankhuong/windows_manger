<template>

  <div class="fixed-header">
    <h3>Edit Proxy Info</h3>
  </div>

  <div class="fixed-cont">
    <el-scrollbar :height="tableHeight">
      <el-form :model="form" label-width="auto">
        <el-form-item label="ID">
          <el-input v-model="form.id" disabled />
        </el-form-item>

        <el-space direction="horizontal" :size="30">
          <el-form-item label="Type">
            <el-radio-group v-model="form.type" style="width:200px;">
              <el-radio-button label="SOCKS5" value="SOCKS5" />
              <el-radio-button label="HTTP" value="HTTP" />
            </el-radio-group>
          </el-form-item>

          <el-form-item label="Host">
            <el-input type="text" v-model="form.ip" />
          </el-form-item>

          <el-form-item label="Port">
            <el-input-number v-model="form.port" />
          </el-form-item>
        </el-space>

        <el-space direction="horizontal" :size="30">
          <el-form-item label="Account">
            <el-input type="text" style="width:200px;" v-model="form.account" />
          </el-form-item>

          <el-form-item label="Password">
            <el-input type="text" v-model="form.password" />
          </el-form-item>

        </el-space>
        <el-divider />

        <el-space direction="horizontal" :size="30">
          <el-form-item label="Country">
            <el-input type="text" style="width:200px;" v-model="form.countryCN" />
          </el-form-item>

          <el-form-item label="Country Code">
            <el-input type="text" v-model="form.country" />
          </el-form-item>


          <el-form-item label="Timezone">
            <el-input type="text" v-model="form.timezone" />
          </el-form-item>

        </el-space>

        <el-space direction="horizontal" :size="30">


          <el-form-item label="Language">
            <el-input type="text" style="width:200px;" v-model="form.language" />
          </el-form-item>

          <el-form-item label="Latitude">
            <el-input type="number" v-model="form.latitude" />
          </el-form-item>

          <el-form-item label="Longitude">
            <el-input type="number" v-model="form.longitude" />
          </el-form-item>
        </el-space>
        <el-form-item label="Remark">
          <el-input type="textarea" v-model="form.remark" />
        </el-form-item>

      </el-form>

    </el-scrollbar>
  </div>
  
  <el-dialog v-model="showConfirmDialog" title="Warning">
    <span>Unsaved changes exist. Are you sure you want to leave?</span>
    <template #footer>
      <el-button @click="cancelNavigation">Cancel</el-button>
      <el-button type="primary" @click="confirmNavigation">Leave</el-button>
    </template>
  </el-dialog>


  <div class="fixed-footer">
    <el-button type="primary" @click="saveData">Save</el-button>
    <el-button type="info" @click="onBack">Cancel</el-button>
  </div>

</template>

<script setup>
import { reactive, watch, ref, onMounted, onUnmounted, toRefs } from 'vue'
import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router'
import { getProxyInfoApi, updateProxyApi } from '../utils/httpApi'
import { ElMessage, ElMessageBox } from 'element-plus' // Added ElMessageBox here!

const router = useRouter()
const route = useRoute()
console.log('Query Params:', route.query.id)

// Unsaved state marker
const hasUnsavedChanges = ref(false)

// Custom dialog control
const showConfirmDialog = ref(false)
let resolveNavigation = null // Used to control navigation Promise resolve

// Save data logic
const saveData = async () => {
  updateProxyApi({ id: form.value.id, data: form.value }).then(res => {
    ElMessage({
      showClose: true,
      message: 'Proxy saved successfully',
      type: 'success'
    })
  }).catch(err => {
    ElMessage({
      showClose: true,
      message: 'Failed to save proxy',
      type: 'error'
    })
  }).finally(() => {
      onBack()
    }
  )
}

// Form data
const data = reactive({
  form: {
    id: null, // ID
    type: null, // Type: SOCKS5 HTTP  HTTPS
    ip: null, // IP
    port: null, // Port
    account: null, // Account
    password: null, // Password
    timezone: null, // Timezone
    country: null, // IP Country Code (e.g., US)
    countryCN: null, // Country Name
    language: null, // zh-CN  en-US
    latitude: null, // Latitude (WGS84)
    longitude: null, // Longitude (WGS84)
    remark: null  // Remark
  }
})
const { form } = toRefs(data)

// Watch for form modifications
watch(form, () => {
  hasUnsavedChanges.value = true
}, { deep: true })

const onBack = () => {
  hasUnsavedChanges.value = false
  router.back()
}

// --------------------------------------------------
// Route Guard Logic
// --------------------------------------------------
onBeforeRouteLeave(async (to, from, next) => {
  if (!hasUnsavedChanges.value) {
    next() // Proceed directly if no changes
    return
  }

  try {
    // Option 1: Use Element Plus confirm box
    const confirm = await ElMessageBox.confirm(
      'Unsaved changes exist. Are you sure you want to leave?',
      'Warning',
      {
        confirmButtonText: 'Leave',
        cancelButtonText: 'Cancel',
        type: 'warning'
      }
    )
    if (confirm) {
      next() // User confirms leaving
    } else {
      next(false) // Cancel navigation
    }
  } catch (error) {
    next(false) // User cancelled operation
  }
})

// Custom dialog confirm callback
const confirmNavigation = () => {
  showConfirmDialog.value = false
  hasUnsavedChanges.value = false
  if (resolveNavigation) resolveNavigation(true)
}

// Custom dialog cancel callback
const cancelNavigation = () => {
  showConfirmDialog.value = false
  if (resolveNavigation) resolveNavigation(false)
}

// Auto-adapt height code
const tableHeight = ref(100)

// Function to calculate table height
const calculateTableHeight = () => {
  const header = document.querySelector('.fixed-header')
  const footer = document.querySelector('.fixed-footer')
  const windowHeight = window.innerHeight
  const headerHeight = header ? header.offsetHeight : 0
  const footerHeight = footer ? footer.offsetHeight : 0
  // Subtract header and footer height, then subtract padding
  tableHeight.value = windowHeight - headerHeight - footerHeight - 40
}

onMounted(() => {
  calculateTableHeight()
  getProxyInfoApi({ id: route.query.id }).then(res => {
    form.value = res.data
  })

  // Listen for window resize events
  window.addEventListener('resize', calculateTableHeight)
})

onUnmounted(() => {
  // Remove window resize listener to prevent memory leaks
  window.removeEventListener('resize', calculateTableHeight)
})

</script>

<style scoped>
.fixed-header {
  padding: 10px 20px 10px 0;
  border-radius: 10px;
}

.fixed-cont {
  margin-top: 10px;
  padding: 10px;
  border-radius: 10px;
  background-color: #FFFFFF;
}

.fixed-footer {
  padding: 10px 20px 10px 0;
  height: 30px;
  bottom: 0;
  right: 0;
}
</style>