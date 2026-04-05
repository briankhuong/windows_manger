<template>

  <div class="fixed-header">
    <el-row :gutter="20">
      <el-col :span="14"><h3>{{ title }}</h3></el-col>
      <el-col :span="10">
        <p style="float:right;">
          <el-button type="primary" size="default" icon="RefreshRight" @click="refreshF" round>
            Regenerate Fingerprint
          </el-button>
        </p>
      </el-col>
    </el-row>
  </div>

  <div class="fixed-cont">
    <el-scrollbar :height="tableHeight">
      <el-form :model="form" label-width="auto" style="padding: 10px">
        <el-row :gutter="20">
          <el-col :span="14">
            <el-form-item label="ID">
              <el-input v-model="form.id" placeholder="Auto-generated" disabled />
            </el-form-item>
            <el-form-item label="Environment">
              <el-input v-model="form.profile" placeholder="Auto-generated" disabled />
            </el-form-item>
            <el-form-item label="Name">
              <el-input v-model="form.name" placeholder="Custom Name" />
            </el-form-item>

            <el-form-item label="Group">
              <el-select v-model="form.groupId" style="width: 100%" placeholder="Select Group" clearable>
                <el-option
                  v-for="item in groupDataList"
                  :key="item.id"
                  :label="item.name"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>

            <el-form-item label="Tags">
              <el-select multiple v-model="form.tids" placeholder="Select Tags">
                <el-option
                  v-for="item in tagDataList"
                  :key="item.id"
                  :label="item.name"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>

            <el-form-item label="Proxy">
              <el-select v-model="form.proxyId" placeholder="Select Proxy" clearable>
                <template #label="{ label, value, len }">
                  <el-row :gutter="20">
                    <el-col :span="6">
                      <el-tag type="info" size="small">ID {{ value }}</el-tag>
                    </el-col>
                    <el-col :span="12">Host {{ labelIndex(label, 0) }}</el-col>
                    <el-col :span="6">Linked {{ labelIndex(label, 1) }}</el-col>
                  </el-row>
                </template>
                <template #header>
                  <el-row :gutter="20">
                    <el-col :span="6">Proxy ID</el-col>
                    <el-col :span="12">Host Address</el-col>
                    <el-col :span="6">Linked Envs</el-col>
                  </el-row>
                </template>
                <el-option
                  v-for="item in proxyDataList"
                  :key="item.id"
                  :label="proxyLabel(item)"
                  :value="item.id"
                >
                  <el-row :gutter="20">
                    <el-col :span="6">
                      <el-tag type="info" size="small">{{ item.id }}</el-tag>
                    </el-col>
                    <el-col :span="12">{{ item.ip }}</el-col>
                    <el-col :span="6">{{ item.wids.length }}</el-col>
                  </el-row>
                </el-option>
              </el-select>
            </el-form-item>
            
            <el-form-item label="Cache Path">
              <el-input v-model="form.dir" placeholder="Auto-generated" disabled />
            </el-form-item>
            <el-form-item label="Remark">
              <el-input v-model="form.remark" rows="4" type="textarea" />
            </el-form-item>
          </el-col>
          
          <el-col :span="10" style="background-color:#F2F6FC; border-radius: 12px;">
            <div class="list-row">
              <div class="label">Browser:</div>
              <div class="value">{{ form.fingerprint.browserBrand }}/{{ form.fingerprint.chromeVersion }}</div>
            </div>
            <div class="list-row">
              <div class="label">OS:</div>
              <div class="value">{{ form.fingerprint.os }} {{ form.fingerprint.osVersion }}</div>
            </div>
            <div class="list-row">
              <div class="label">User Agent:</div>
              <div class="value">{{ form.fingerprint.userAgent }}</div>
            </div>
            <div class="list-row">
              <div class="label">CPU/Memory:</div>
              <div class="value">{{ form.fingerprint.cpuCore }} Core / {{ form.fingerprint.memory }} GB</div>
            </div>
            <div class="list-row">
              <div class="label">GPU Info:</div>
              <div class="value">{{ form.fingerprint.gpuVendor }} / {{ form.fingerprint.gpuRenderer }}
                ({{ form.fingerprint.gpuArch }})
              </div>
            </div>
            <div class="list-row">
              <div class="label">Screen Info:</div>
              <div class="value" v-if="form.fingerprint.screen">
                {{ form.fingerprint.screen.width }} * {{ form.fingerprint.screen.height }}
              </div>
            </div>
            <div class="list-row">
              <div class="label">WebGL:</div>
              <div class="value">{{ form.fingerprint.webGLReport }}
              </div>
            </div>
            <div class="list-row">
              <div class="label">Language:</div>
              <div class="value">Auto-match via IP</div>
            </div>
            <div class="list-row">
              <div class="label">Timezone:</div>
              <div class="value">Auto-match via IP</div>
            </div>
            <div class="list-row">
              <div class="label">Location:</div>
              <div class="value">Auto-match via IP</div>
            </div>
          </el-col>
        </el-row>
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
import { reactive, watch, ref, onMounted, onUnmounted, toRefs, computed } from "vue";
import { useRouter, useRoute, onBeforeRouteLeave } from "vue-router";
import {
  fingerprintApi, generateProfileApi,
  getGroupListApi,
  getProxyListApi,
  getTagListApi,
  getWindowInfoApi, saveWindowApi,
  updateWindowApi
} from "../utils/httpApi";
import { ElMessage, ElMessageBox } from "element-plus"; // Added ElMessageBox

const router = useRouter();
const route = useRoute();
console.log("Query Params:", route.query.id, route.query.type);
const title = ref(route.query.type === "new" ? "New Environment" : "Edit Environment");

// Unsaved state marker
const hasUnsavedChanges = ref(false);

// Custom dialog control
const showConfirmDialog = ref(false);
let resolveNavigation = null; // Used to control navigation Promise resolve

// Save data logic
const saveData = async () => {
  if (route.query.type === "new") {
    saveWindowApi(form.value).then(res => {
      ElMessage({
        showClose: true,
        message: "Environment created successfully",
        type: "success"
      });
    }).catch(err => {
      console.log("Failed to create environment", err.message);
      ElMessage({
        showClose: true,
        message: "Failed to create environment: " + err.message,
        type: "error"
      });
    }).finally(() => {
        onBack();
      }
    );
  } else {
    updateWindowApi({ id: form.value.id, data: form.value }).then(res => {
      ElMessage({
        showClose: true,
        message: "Environment updated successfully",
        type: "success"
      });
    }).catch(err => {
      ElMessage({
        showClose: true,
        message: "Failed to update environment: " + err.message,
        type: "error"
      });
    }).finally(() => {
        onBack();
      }
    );
  }

};

const tagDataList = ref([]);
const groupDataList = ref([]);
const proxyDataList = ref([]);

// Form data
const data = reactive({
  form: {
    id: null,  // ID
    groupId: null,  // Group ID
    proxyId: null, // Proxy ID
    name: `P-${Number(route.query.total) + 1}`, // Custom Name
    tids: [],
    profile: null, // Randomly generated profile name / cache folder name
    status: 0, // Status: 0 not running, -1 open error, 1 open success
    dir: null, // Cache directory path
    fingerprint: {}, // Fingerprint info
    cookie: null, // Cookie cache
    remark: null  // Remark
  }
});
const { form } = toRefs(data);

// Convert string to index data
const labelIndex = (str, index) => {
  if (str !== null && str !== "" && /\//.test(str)) {
    return str.split("/")[index];
  }
  return "";
};

const proxyLabel = (data) => {
  if (data) {
    return data.ip + "/" + data.wids.length;
  }
  return "";
};

// Watch for form modifications
watch(form, () => {
  hasUnsavedChanges.value = true;
}, { deep: true });

const refreshF = () => {
  if (route.query.type === "edit") {
    generateProfileApi().then(res => {
      form.value.profile = res.data;
    });
  }

  fingerprintApi().then(res => {
    form.value.fingerprint = res.data;
  });
};

const onBack = () => {
  hasUnsavedChanges.value = false;
  router.back();
};

// --------------------------------------------------
// Route Guard Logic
// --------------------------------------------------
onBeforeRouteLeave(async (to, from, next) => {
  if (!hasUnsavedChanges.value) {
    next(); // Proceed directly if no changes
    return;
  }

  try {
    // Option 1: Use Element Plus confirm box
    const confirm = await ElMessageBox.confirm(
      "Unsaved changes exist. Are you sure you want to leave?",
      "Warning",
      {
        confirmButtonText: "Leave",
        cancelButtonText: "Cancel",
        type: "warning"
      }
    );
    if (confirm) {
      next(); // User confirms leaving
    } else {
      next(false); // Cancel navigation
    }
  } catch (error) {
    next(false); // User cancelled operation
  }
});

// Custom dialog confirm callback
const confirmNavigation = () => {
  showConfirmDialog.value = false;
  hasUnsavedChanges.value = false;
  if (resolveNavigation) resolveNavigation(true);
};

// Custom dialog cancel callback
const cancelNavigation = () => {
  showConfirmDialog.value = false;
  if (resolveNavigation) resolveNavigation(false);
};


// Auto-adapt height code
const tableHeight = ref(100);

// Function to calculate table height
const calculateTableHeight = () => {
  const header = document.querySelector(".fixed-header");
  const footer = document.querySelector(".fixed-footer");
  const windowHeight = window.innerHeight;
  const headerHeight = header ? header.offsetHeight : 0;
  const footerHeight = footer ? footer.offsetHeight : 0;
  // Subtract header and footer height, then subtract padding
  tableHeight.value = windowHeight - headerHeight - footerHeight - 45;
};

onMounted(() => {
  calculateTableHeight();
  
  // Get proxy data
  getProxyListApi().then(res => {
    res.data.sort((a, b) => a.wids.length - b.wids.length);
    proxyDataList.value = res.data;
  });

  // Get tag data
  getTagListApi().then(res => {
    tagDataList.value = res.data;
  });

  // Get group data
  getGroupListApi().then(res => {
    groupDataList.value = res.data;
  });

  if (route.query.type === "edit") {
    // Edit mode
    getWindowInfoApi({ id: route.query.id }).then(res => {
      if (res.data.tags && res.data.tags.length > 0) {
        const tids = res.data.tags.map(item => item.id);
        delete res.data.tags;
        form.value = { ...res.data, tids: tids };
      } else {
        form.value = res.data;
        form.value.tids = [];
        delete form.value.tags;
      }
      if (form.value.groupId !== null && form.value.groupId !== undefined) {
        form.value.groupId = Number(form.value.groupId);
      }
      if (res.data.fingerprint.length > 0) {
        form.value.fingerprint = JSON.parse(res.data.fingerprint);
      }
    });
  } else {
    // New mode
    fingerprintApi().then(res => {
      form.value.fingerprint = res.data;
    });
  }

  // Listen for window resize events
  window.addEventListener("resize", calculateTableHeight);
});

onUnmounted(() => {
  // Remove window resize event listener to prevent memory leaks
  window.removeEventListener("resize", calculateTableHeight);
});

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

.list-row {
  display: flex;
  justify-content: space-between;
  padding: 5px 0;
}

.list-row:last-child {
  border-bottom: none;
}

.label {
  font-weight: 500;
  color: #333; /* Dark text */
  flex-basis: 40%;
}

.value {
  font-size: 14px;
  color: #000000; /* Deep black text */
  flex-basis: 60%;
}
</style>