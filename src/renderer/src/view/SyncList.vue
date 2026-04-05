<template>
  <div class="fixed-header">
    <h3>Window Sync</h3>
  </div>

  <div class="fixed-cont" :style="{ height: tableHeight + 'px' }">
    <el-row :gutter="20">
      <el-col :span="16">
        <el-table 
          :data="tableData"
          style="width: 100%"
          v-loading="loading"
          size="small"
          row-key="id"
          class="fixed-cont"
          stripe
          :height="tableHeight"
          ref="multipleTableRef"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="45" />
          <el-table-column prop="id" align="center" label="Env ID" min-width="80" sortable>
            <template #default="scope">
              <el-tag type="primary" size="small">{{ scope.row.id }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="Name" min-width="100" show-overflow-tooltip />
          <el-table-column prop="chromePort" label="Port" min-width="80" />
          <el-table-column prop="hwnd" label="Handle" min-width="80" />
          <el-table-column prop="master" label="Master" min-width="80">
            <template #default="scope">
              <el-tag type="success" v-if="scope.row.master" size="small">Yes</el-tag>
              <el-tag type="info" v-else size="small">No</el-tag>
            </template>
          </el-table-column>
          <el-table-column fixed="right" align="center" label="Set Master" min-width="120">
            <template #default="scope">
              <el-button 
                :icon="Monitor" 
                :disabled="syncStatus" 
                :type="scope.row.id === lastMasetId ? 'success' : ''"
                size="small" 
                @click="onSetMater(scope.row.id)"
              >
                Master
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-col>
      <el-col :span="8">
        <el-card style="width: 98%;" shadow="Hover">
          <template #header>
            <div class="card-header">
              <span>Control Panel</span>
            </div>
          </template>

          <p>
            <el-text type="info">Window Arrangement</el-text>
          </p>
          <el-button size="small" :icon="FullScreen" @click="onSortWin('all')" :disabled="tableData.length < 2">
            Arrange All
          </el-button>
          <el-button size="small" type="info" :icon="Check" @click="onSortWin('select')" :disabled="ids.length < 2">
            Arrange Selected
          </el-button>
          <el-button size="small" type="primary" :icon="Check" @click="diyWH = true" :disabled="ids.length < 2">
            Custom Size
          </el-button>
          <p>
            <el-text type="info" size="small">Arranged by Env ID descending in screen Z-order</el-text>
          </p>
          <p>
            <el-text type="info">Synchronizer</el-text>
          </p>
          <div v-if="!syncStatus">
            <el-button size="small" :icon="VideoPlay" :disabled="tableData.length < 2" @click="startSync('all')">
              Sync All
            </el-button>
            <el-button size="small" type="info" :icon="Check" :disabled="ids.length < 2" @click="startSync('select')">
              Sync Selected
            </el-button>
          </div>

          <el-button type="danger" size="small" v-else :icon="CircleCloseFilled" @click="stopSync">Stop Sync</el-button>
          <br />
          <el-text type="info" size="small">If no master is selected, the window with the highest Env ID defaults to master</el-text>
          <br />
          <el-text type="info" size="small">Keyboard events: Some keys and numpad inputs will not be synced</el-text>

          <template #footer>
            <span>
              <el-text type="info" size="small">Total Windows </el-text> 
              <el-text tag="b">{{ tableData.length }}</el-text>
            </span><br />
            <span>
              <el-text type="info" size="small">Sync and arrangement require more than 2 windows.</el-text>
            </span>
          </template>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog
      v-model="diyWH"
      width="500"
      title="Custom Window Size"
    >
      <el-row :gutter="20">
        <el-col :span="12">
          <el-input
            type="number"
            placeholder="Width"
            v-model="whform.width"
            max="1920"
            min="300"
          >
            <template #prepend>Width</template>
          </el-input>
        </el-col>
        <el-col :span="12">
          <el-input
            type="number"
            placeholder="Height"
            max="1080"
            min="300"
            v-model="whform.height"
          >
            <template #prepend>Height</template>
          </el-input>
        </el-col>
      </el-row>

      <template #footer>
        <div class="dialog-footer">
          <el-button @click="diyWH = false">Close</el-button>
          <el-button type="primary" @click="onSortWin('diy')">
            Confirm
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>

  <div class="fixed-footer">
    <el-text size="small" type="info">Selected {{ ids.length }}</el-text>
  </div>

</template>

<script setup>
import { ref, onMounted, onUnmounted, reactive, toRefs, onActivated, onDeactivated } from "vue";
import {
  sortWinApi, stopSyncApi,
  syncListApi, syncStatusApi, syncWinApi
} from "../utils/httpApi";
import { ElMessage, ElNotification } from "element-plus";
import {
  Check,
  CircleCloseFilled,
  FullScreen,
  Monitor,
  VideoPlay
} from "@element-plus/icons-vue";
import { useWebSocketStore } from "../store";

const wsStore = useWebSocketStore();

const lastMasetId = ref(0);

const loading = ref(true);
const multipleTableRef = ref();
const ids = ref([]);
const tableData = ref([]);
const syncStatus = ref(true);
const diyWH = ref(false);

const data = reactive({
  whform: {
    width: 516,
    height: 516
  }
});
const { whform } = toRefs(data);

const onSetMater = (id) => {
  if (id === lastMasetId.value) {
    lastMasetId.value = 0;
  } else {
    lastMasetId.value = id;
  }
};

const onSortWin = (type) => {
  let data = null;
  let screen = null;
  diyWH.value = false;
  
  if (type === "all") {
    if (tableData.value.length < 1) {
      ElMessage({
        showClose: true,
        message: "Arrangement requires at least 2 windows.",
        type: "error"
      });
      return;
    }
  } else {
    if (type === "diy") {
      if (whform.value.width < 516 || whform.value.height < 516) {
        ElMessage({
          showClose: true,
          message: "Minimum window size is 516x516.",
          type: "error"
        });
        return;
      }
      screen = whform.value;
    }
    data = ids.value;
  }
  
  sortWinApi({ ids: data, screen: screen }).then((res) => {
    ElMessage({
      showClose: true,
      message: "Windows arranged.",
      type: "success"
    });
  });
};

const stopSync = () => {
  stopSyncApi().then(res => {
    tableData.value.forEach((row) => {
      row.master = false;
    });

    syncStatus.value = res.status;
    ElNotification({
      title: "Notification",
      message: "Synchronizer stopped.",
      type: "error"
    });
  });
};

const startSync = (type) => {
  let data = null;
  if (type === "all") {
    if (tableData.value.length < 1) {
      ElMessage({
        showClose: true,
        message: "Sync requires at least 2 windows.",
        type: "error"
      });
      return;
    }
  } else {
    if (ids.value.length < 1) {
      ElMessage({
        showClose: true,
        message: "Sync requires at least 2 selected windows.",
        type: "error"
      });
      return;
    }
    data = ids.value;
  }

  let masterId = lastMasetId.value > 0 ? lastMasetId.value : null;

  syncWinApi({ masterId: masterId, ids: data }).then((res) => {
    ElNotification({
      title: "Notification",
      message: "Synchronizer started.",
      type: "success"
    });
  });
};

// Checkbox selected data
function handleSelectionChange(selection) {
  console.log("Checkbox selected data length:", selection.length);
  ids.value = selection.map(item => item.id);
}

const getData = () => {
  loading.value = true;
  syncListApi().then(res => {
    tableData.value = res.data;
    loading.value = false;
  });

  syncStatusApi().then(res => {
    syncStatus.value = res.status;
  });
};

// Auto-adapt height
const tableHeight = ref(400);

// Calculate table height function
const calculateTableHeight = () => {
  const header = document.querySelector(".fixed-header");
  const footer = document.querySelector(".fixed-footer");
  const windowHeight = window.innerHeight;
  const headerHeight = header ? header.offsetHeight : 0;
  const footerHeight = footer ? footer.offsetHeight : 0;
  // Subtract header and footer height, then subtract padding
  tableHeight.value = windowHeight - headerHeight - footerHeight - 60;
};

// Define mapping of WS event types and handlers
const eventHandlers = {
  windowOpenResult: (res) => {
    const index = tableData.value.findIndex((row) => row.id === res.id);
    // Add only if it doesn't exist
    if (index === -1) {
      tableData.value.push(res);
    }
  },
  syncResult: (res) => {
    syncStatus.value = res.status;
    if (lastMasetId.value === 0) {
      lastMasetId.value = res.id;
    }
    if (res.id !== lastMasetId.value) {
      // Cancel previous master control info
      tableData.value.filter((row) => row.id === lastMasetId.value).forEach((row) => {
        row.master = false;
      });
    }

    lastMasetId.value = res.id;
    tableData.value.filter((row) => row.id === res.id).forEach((row) => {
      row.master = true;
    });
  }
};

onActivated(() => {
  // Executed when the component is activated
  getData();
});

onDeactivated(() => {
  // Executed when the component is deactivated
});

onMounted(() => {
  calculateTableHeight();
  Object.entries(eventHandlers).forEach(([eventType, handler]) => {
    wsStore.on(eventType, handler);
  });

  // Listen for window resize events
  window.addEventListener("resize", calculateTableHeight);
});

onUnmounted(() => {
  Object.entries(eventHandlers).forEach(([eventType, handler]) => {
    wsStore.off(eventType, handler);
  });
  // Remove window resize listener to prevent memory leaks
  window.removeEventListener("resize", calculateTableHeight);
});

</script>

<style scoped>
.fixed-cont {
  margin-top: 10px;
  padding: 10px;
  border-radius: 10px;
  background-color: #FFFFFF;
}
</style>