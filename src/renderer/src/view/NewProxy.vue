<template>
  <div class="fixed-header">
    <h3>Add Proxy</h3>
    <el-row :gutter="20">
      <el-col :span="12">
        <div class="box-p">
          <el-text size="small">
            <span>Instructions</span><br />
            <span style="color: red"> 1. Only HTTP and SOCKS5 proxy types are supported.</span><br />
            <span style="color: red"> 2. If there is no prefix, set the import type below; if a prefix exists, it will be automatically recognized.</span><br />
            <span> 3. Enter one proxy per line. The host only supports IPv4 addresses.</span><br />
            <span style="color: black;font-size: large"> Input Format (IPv4 only, IP and Port are required)<br />  [Type]://[IP]:[Port]:[Account]:[Password]{Remark}</span><br />
            <span> 192.168.0.1:8000:proxy_username:proxy_password{remark}</span><br />
            <span> http://192.168.0.1:8000:proxy_username:proxy_password{remark}</span><br />
            <span> socks5://192.168.0.1:8000:proxy_username:proxy_password{remark}</span><br />
          </el-text>
        </div>
      </el-col>
      <el-col :span="12">
        <el-input :autosize="{ minRows: 12, maxRows: 13 }" v-model="inputText" type="textarea" size="small"
                  class="box-p"
                  placeholder="Enter according to the format on the left, one proxy per line."
        />
      </el-col>
    </el-row>

    <div class="mb-4" style="padding:10px 0 10px 0; text-align: center">
      <div class="mb-4" style="float: left;">
        <el-radio-group v-model="typeRadio">
          <el-radio-button label="SOCKS5" value="SOCKS5" />
          <el-radio-button label="HTTP" value="HTTP" />
        </el-radio-group>
      </div>

      <div class="mb-4" style="float: right;">
        <el-text size="large" style="margin-right: 10px">Total: {{ tableData.length }}</el-text>
        <el-button type="success" @click="onParseBtn" :icon="HelpFilled">Parse & Import</el-button>
        <el-button type="info" @click="onClearBtn" :icon="MagicStick">Clear / Reset</el-button>

        <el-button type="primary" v-if="!checkALload" @click="onCheckAllBtn(1)" :icon="Odometer">Test All
        </el-button>
        <el-button type="danger" v-else @click="onCheckAllBtn(2)" loading>Stop Testing</el-button>
      </div>
    </div>
  </div>

  <el-table :data="tableData"
            style="width:100%"
            size="small"
            :height="tableHeight"
            stripe
            class="fixed-cont"
  >
    <el-table-column prop="type" label="Type" min-width="70" />
    <el-table-column prop="ip" label="Host" min-width="120" />
    <el-table-column prop="port" label="Port" min-width="60" />
    <el-table-column prop="account" label="Username" min-width="100" />
    <el-table-column prop="password" label="Password" min-width="100" />
    <el-table-column prop="remark" label="Remark" min-width="120" />
    <el-table-column prop="checkData" label="Status" min-width="230">
      <template #default="scope">
        <el-progress
          :percentage="100"
          status="warning"
          :indeterminate="true"
          :duration="8"
          v-if="scope.row.checkLoad"
        />
        <template v-else-if="scope.row.checkData===null && !scope.row.checkLoad">
          <el-space wrap>
            <el-icon color="#409efc" class="no-inherit">
              <Odometer />
            </el-icon>
            <el-text size="small">Untested</el-text>
          </el-space>
        </template>

        <template v-else>
          <template v-for="(item, index) in parseStatus(scope.row.checkData)" :key="index">
            <el-text size="small">
              <el-icon :color="item.status === 'connected' ? '#67C23A' : '#F56C6C'">
                <SuccessFilled v-if="item.status === 'connected'" />
                <CircleCloseFilled v-else />
              </el-icon>
              <el-text style="margin-left: 5px; margin-right: 10px" size="small">
                {{ item.name }}
              </el-text>
            </el-text>
          </template>
        </template>
      </template>
    </el-table-column>
    <el-table-column prop="ipInfo" label="IP Location" width="200">
      <template #default="scope">
        <template v-if="scope.row.ipInfo">
          <el-text size="small" v-model="scope.row.ipInfo.countryCN"></el-text>
          /
          <el-text size="small" v-model="scope.row.ipInfo.location"></el-text>
        </template>
      </template>
    </el-table-column>
    <el-table-column fixed="right" align="center" label="Action" min-width="50">
      <template #default="scope">
        <el-tooltip
          class="box-item"
          effect="dark"
          content="Test Proxy"
          placement="bottom-start"
        >
          <el-button type="warning" icon="Link" size="small" @click="onOneCheck(scope.row)"
                     :disabled="scope.row.checkLoad" circle />
        </el-tooltip>
      </template>
    </el-table-column>
  </el-table>

  <div class="fixed-footer">
    <el-button type="primary" @click="saveData" :disabled="saveStatus">Save</el-button>
    <el-button type="info" @click="router.back()">Cancel</el-button>
  </div>

</template>

<script setup>
import { reactive, computed, ref, onMounted, onUnmounted } from "vue";
import { importProxyApi, testProxyApi } from "../utils/httpApi";
import { ElMessage, ElNotification } from "element-plus";
import { useRouter } from "vue-router";
import {
  Check,
  CircleCloseFilled,
  Close,
  CloseBold,
  Edit, HelpFilled, MagicStick,
  Odometer,
  Select,
  SuccessFilled
} from "@element-plus/icons-vue";
import async from "async";

const router = useRouter();

const tableData = ref([]);
const typeRadio = ref("SOCKS5");

const inputText = ref("");
const saveStatus = ref(true);
const checkALload = ref(false);

const onClearBtn = () => {
  tableData.value = [];
  inputText.value = "";
  saveStatus.value = true;
};

// Test all proxies
const onCheckAllBtn = async (status) => {
  if (status === 2) {
    for (const item of tableData.value) {
      if (item.getIng) {
        continue;
      }
      item.checkLoad = false;
    }
    checkALload.value = false;
    return;
  } else {
    if (tableData.value && tableData.value.length > 0) {
      checkALload.value = true;
      ElMessage({
        type: "info",
        showClose: true,
        message: "Batch proxy testing started.",
        center: true
      });
      for (const item of tableData.value) {
        if (item.getIng) {
          continue;
        }
        item.checkLoad = true;
      }

      for (const item of tableData.value) {
        if (item.getIng) {
          continue;
        }
        let data = item;
        delete data.id;
        delete data.checkData;
        delete data.proxy;
        item.getIng = true;
        try {
          const res = await testProxyApi(data);
          item.checkData = res.data.pings;
          item.ipInfo = res.data.ipInfo;
          if (!checkALload.value) {
            return;
          }
        } catch (err) {
          checkALload.value = false;
        } finally {
          item.getIng = false;
          item.checkLoad = false;
        }
      }

      checkALload.value = false;

    } else {
      ElMessage({
        type: "error",
        showClose: true,
        message: "Proxy list cannot be empty.",
        center: true
      });
    }
  }
};

// Test single proxy
const onOneCheck = async (item) => {
  if (checkALload.value) {
    return;
  }
  if (item.getIng) {
    return;
  }
  let data = item;
  delete data.id;
  delete data.checkData;
  delete data.proxy;
  item.getIng = true;
  item.checkLoad = true;
  try {
    const res = await testProxyApi(data);
    item.checkData = res.data.pings;
    item.ipInfo = res.data.ipInfo;
  } finally {
    item.getIng = false;
    item.checkLoad = false;
  }
};

const saveData = async () => {
  if (tableData.value.length === 0) {
    return;
  }

  let data = tableData.value;
  for (const item of data) {
    delete item.id;
    delete item.checkData;
    delete item.checkLoad;
    delete item.getIng;
    delete item.ipInfo;
  }
  
  saveStatus.value = true;
  importProxyApi(data).then(
    () => {
      ElNotification({
        title: "Success",
        message: "Saved successfully.",
        type: "success"
      });

      router.push("/proxy");
    }
  ).catch(err => {
    saveStatus.value = false;
    ElNotification({
      title: "Error",
      message: `Failed to save data: ${err.message}`,
      type: "error"
    });
  });
};

const parseStatus = (json) => {
  try {
    if (json == null) return [];
    if (Array.isArray(json)) return json;
    if (typeof json === "object") return [json];
    if (typeof json === "string") {
      const parsed = JSON.parse(json);
      return Array.isArray(parsed) ? parsed : [parsed];
    }
    return [json];
  } catch (e) {
    return [];
  }
};

const onParseBtn = () => {
  if (inputText.value.length === 0) {
    ElMessage({
      type: "error",
      showClose: true,
      message: "Input cannot be empty.",
      center: true
    });
  } else {
    const proxies = inputText.value.split("\n");
    tableData.value = proxies.filter(f => f.trim()).map((proxy, index) => parseProxy(proxy, index));
    saveStatus.value = false;
  }
};

const parseProxy = (proxy, index) => {
  let type = typeRadio.value; // Default type
  let ip = "",
      port = 0,
      account = "",
      password = "",
      remark = "";
  const proxyLower = proxy.toLowerCase();

  if (proxyLower.startsWith("socks5://")) {
    type = "SOCKS5";
    proxy = proxy.substring(9);
  } else if (proxyLower.startsWith("http://")) {
    type = "HTTP";
    proxy = proxy.substring(7);
  }

  // Extract remark if it exists
  const remarkIndex = proxy.indexOf("{");
  if (remarkIndex !== -1) {
    remark = proxy.substring(remarkIndex + 1, proxy.length - 1);
    proxy = proxy.substring(0, remarkIndex).trim();
  }

  // Regex to make username and password optional
  const proxyRegex = /^([a-zA-Z0-9.-]+):(\d{1,5})(?::([a-zA-Z0-9._-]*):([a-zA-Z0-9._-]*))?$/;

  if (!proxyRegex.test(proxy)) {
    throw new Error("Invalid proxy format");
  }

  const parts = proxy.match(proxyRegex);

  ip = parts?.[1] || "";
  port = Number(parts?.[2] || "");

  if (parts?.[3] && parts[4]) {
    account = parts[3];
    password = parts[4];
  }

  return {
    id: index,
    type: type,
    ip: ip,
    port: port,
    account: account,
    password: password,
    remark: remark,
    proxy: proxyLower,
    ipInfo: {},
    checkLoad: false,
    getIng: false,
    checkData: null
  };
};

// Auto-adapt height code
const tableHeight = ref(100);

// Calculate table height function
const calculateTableHeight = () => {
  const header = document.querySelector(".fixed-header");
  const footer = document.querySelector(".fixed-footer");
  const windowHeight = window.innerHeight;
  const headerHeight = header ? header.offsetHeight : 0;
  const footerHeight = footer ? footer.offsetHeight : 0;
  // Subtract header and footer height, then subtract padding
  tableHeight.value = windowHeight - headerHeight - footerHeight - 20;
};

onMounted(() => {
  calculateTableHeight();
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
  padding: 10px;
  height: 350px;
}

.box-p {
  width: 98%;
  height: 220px;
  padding: 10px;
  background-color: #FFFFFF;
  border-radius: 10px;
}

.fixed-footer {
  padding: 10px;
  height: 30px;
  bottom: 0;
  right: 0;
}
</style>