<template>
  <div class="fixed-header">
    <h3>System Settings</h3>
  </div>

  <div class="fixed-cont" :style="{ height: tableHeight + 'px' }">
    <el-row :gutter="20">
      <el-col :span="12">
        <el-row :gutter="10">
          <el-col :span="7"><h5>Tag Manager ({{ tagDataList.length }})</h5></el-col>
          <el-col :span="17" align="right" style="padding-right: 25px">
            <p>
              <el-form v-model="tagForm" :inline="true">
                <el-form-item label="Add">
                  <el-input type="text" v-model="tagForm.name" placeholder="Tag Name" style="width: 200px"></el-input>
                  <el-color-picker v-model="tagForm.color" style="margin-left: 10px;margin-right: 10px" />
                  <el-tooltip
                    class="box-item"
                    effect="dark"
                    content="Save"
                    placement="bottom-start"
                  >
                    <el-button type="primary" icon="UploadFilled" size="small" @click="saveTag" circle />
                  </el-tooltip>
                </el-form-item>
              </el-form>
            </p>
          </el-col>
        </el-row>

        <el-table :data="tagDataList"
                  style="width:100%"
                  size="small"
                  :height="200"
                  row-key="id"
        >
          <el-table-column fixed prop="id" label="ID" width="50" />
          <el-table-column prop="name" label="Name" min-width="150">
            <template #default="scope">
              <el-input v-model="scope.row.name"></el-input>
            </template>
          </el-table-column>
          <el-table-column prop="color" label="Color">
            <template #default="scope">
              <el-color-picker v-model="scope.row.color" />
            </template>
          </el-table-column>
          <el-table-column fixed="right" align="center" label="Action" min-width="120">
            <template #default="scope">
              <el-tooltip
                class="box-item"
                effect="dark"
                content="Update"
                placement="bottom-start"
              >
                <el-button type="primary" icon="UploadFilled" size="small" @click="updateTag(scope.row)" circle />
              </el-tooltip>
              <el-tooltip
                class="box-item"
                effect="dark"
                content="Delete"
                placement="bottom"
              >
                <el-button type="danger" icon="Delete" size="small" @click="delTag(scope.row.id)" circle />
              </el-tooltip>
            </template>
          </el-table-column>
        </el-table>
      </el-col>

      <el-col :span="12">
        <el-row :gutter="20">
          <el-col :span="7"><h5>Group Manager ({{ groupDataList.length }})</h5></el-col>
          <el-col :span="17" align="right" style="padding-right: 25px">
            <p>
              <el-form v-model="groupForm" :inline="true">
                <el-form-item label="Add">
                  <el-input type="text" v-model="groupForm.name" placeholder="Group Name" style="width: 200px"></el-input>
                  <el-color-picker v-model="groupForm.color" style="margin-left: 10px;margin-right: 10px" />
                  <el-tooltip
                    class="box-item"
                    effect="dark"
                    content="Save"
                    placement="bottom-start"
                  >
                    <el-button type="primary" icon="UploadFilled" size="small" @click="saveGroup" circle />
                  </el-tooltip>
                </el-form-item>
              </el-form>
            </p>
          </el-col>
        </el-row>

        <el-table :data="groupDataList"
                  style="width:100%"
                  size="small"
                  :height="200"
                  row-key="id"
        >
          <el-table-column fixed prop="id" label="ID" width="50" />
          <el-table-column prop="name" label="Name" min-width="150">
            <template #default="scope">
              <el-input v-model="scope.row.name"></el-input>
            </template>
          </el-table-column>
          <el-table-column prop="color" label="Color">
            <template #default="scope">
              <el-color-picker v-model="scope.row.color" />
            </template>
          </el-table-column>
          <el-table-column fixed="right" align="center" label="Action" min-width="120">
            <template #default="scope">
              <el-tooltip
                class="box-item"
                effect="dark"
                content="Update"
                placement="bottom-start"
              >
                <el-button type="primary" icon="UploadFilled" size="small" @click="updateGroup(scope.row)" circle />
              </el-tooltip>
              <el-tooltip
                class="box-item"
                effect="dark"
                content="Delete"
                placement="bottom"
              >
                <el-button type="danger" icon="Delete" size="small" @click="delGroup(scope.row.id)" circle />
              </el-tooltip>
            </template>
          </el-table-column>
        </el-table>
      </el-col>
    </el-row>

    <H4>Browser Settings</H4>

    <div class="mt-4">
      <el-input
        v-model="configData.cachePath"
        disabled
        style="max-width: 90%"
        placeholder="Not set."
      >
        <template #prepend><span style="width: 120px">Cache Directory</span></template>
      </el-input>
      <el-button @click="openDirectory">Select Directory</el-button>
    </div>
    <p></p>

    <div class="mt-4">
      <el-input
        v-model="configData.chromePath"
        disabled
        style="max-width: 90%"
        placeholder="Not set."
      >
        <template #prepend><span style="width: 120px">Chrome.exe Path</span></template>
      </el-input>
      <el-button @click="openFile">Select Path</el-button>
    </div>
    <br />
    <el-text>ADS Migration Guide:</el-text>
    <br />
    <el-text>1. Manually create D:/bycache/chrome_data, set Cache Directory to D:/bycache</el-text>
    <br />
    <el-text>2. Copy ADS cache directory into chrome_data</el-text>
    <br />
    <el-text>3. Environment Manager -> Import Directory, select D:/bycache/chrome_data</el-text>
  </div>

  <div class="fixed-footer">
  </div>

</template>

<script setup>
import { ref, onMounted, onUnmounted, reactive, toRefs } from "vue";
import { useRouter } from "vue-router";
import {
  addGroupApi,
  addTagApi, delGroupApi,
  delTagApi,
  getGroupListApi, getConfigApi,
  getTagListApi,
  updateGroupApi,
  updateTagApi, updateConfigApi
} from "../utils/httpApi";
import { ElMessage } from "element-plus";

const router = useRouter();

// Form data
const data = reactive({
  tagForm: {
    name: "",
    color: "#cfd2ff"
  },
  groupForm: {
    name: "",
    color: "#d583f1"
  },
  configData: {
    id: null,
    cachePath: "",
    chromePath: ""
  }
});

const { tagForm, groupForm, configData } = toRefs(data);

const tagDataList = ref([]);
const groupDataList = ref([]);

const getData = () => {
  // Get tag data
  getTagListApi().then(res => {
    tagDataList.value = res.data;
  });
  // Get group data
  getGroupListApi().then(res => {
    groupDataList.value = res.data;
  });
  // Get config data
  getConfigApi().then(res => {
    if (res.data) {
      configData.value = res.data;
    }
  });
};

const saveTag = () => {
  if (tagForm.value.name) {
    addTagApi(tagForm.value).then(res => {
      tagDataList.value.push(res.data);
      ElMessage({
        showClose: true,
        message: `Added tag ${tagForm.value.name} successfully`,
        type: "success"
      });
      tagForm.value.name = "";
    });
  } else {
    ElMessage({
      showClose: true,
      message: `Tag name cannot be empty`,
      type: "error"
    });
  }
};

const saveGroup = () => {
  if (groupForm.value.name) {
    addGroupApi(groupForm.value).then(res => {
      groupDataList.value.push(res.data);
      ElMessage({
        showClose: true,
        message: `Added group ${groupForm.value.name} successfully`,
        type: "success"
      });
      groupForm.value.name = "";
    });
  } else {
    ElMessage({
      showClose: true,
      message: `Group name cannot be empty`,
      type: "error"
    });
  }
};

const updateTag = (row) => {
  updateTagApi({ id: row.id, data: row }).then(res => {
    ElMessage({
      showClose: true,
      message: `Updated tag ${row.id} successfully`,
      type: "success"
    });
  });
};

const updateGroup = (row) => {
  updateGroupApi({ id: row.id, data: row }).then(res => {
    ElMessage({
      showClose: true,
      message: `Updated group ${row.id} successfully`,
      type: "success"
    });
  });
};

const delTag = (id) => {
  delTagApi({ id }).then(res => {
    ElMessage({
      showClose: true,
      message: `Deleted tag ${id} successfully`,
      type: "success"
    });
    // Refresh tag data
    getTagListApi().then(res => {
      tagDataList.value = res.data;
    });
  });
};

const delGroup = (id) => {
  delGroupApi({ id }).then(res => {
    ElMessage({
      showClose: true,
      message: `Deleted group ${id} successfully`,
      type: "success"
    });
    // Refresh group data
    getGroupListApi().then(res => {
      groupDataList.value = res.data;
    });
  });
};

const openDirectory = async () => {
  const path = await window.electronAPI.invoke("common-choose-path", "openDirectory");
  if (path) {
    configData.value.cachePath = path;
    await updateConfigApi({ id: configData.value.id, data: { cachePath: path } });
  } else {
    ElMessage({
      showClose: true,
      message: `Directory selection cancelled`,
      type: "error"
    });
  }
};

const openFile = async () => {
  const path = await window.electronAPI.invoke("common-choose-path", "openFile");
  let msg;
  if (path) {
    if (/.exe/.test(path)) {
      configData.value.chromePath = path;
      await updateConfigApi({ id: configData.value.id, data: { chromePath: path } });
      return;
    } else {
      msg = "Not an .exe file";
    }
  } else {
    msg = "Exe path selection cancelled";
  }

  ElMessage({
    showClose: true,
    message: msg,
    type: "error"
  });
};

// Auto-adapt height code
const tableHeight = ref(400);

// Function to calculate table height
const calculateTableHeight = () => {
  const header = document.querySelector(".fixed-header");
  const footer = document.querySelector(".fixed-footer");
  const windowHeight = window.innerHeight;
  const headerHeight = header ? header.offsetHeight : 0;
  const footerHeight = footer ? footer.offsetHeight : 0;
  // Subtract header and footer height, then subtract content area padding
  tableHeight.value = windowHeight - headerHeight - footerHeight - 45;
};

onMounted(() => {
  calculateTableHeight();
  getData();
  // Listen for window resize events
  window.addEventListener("resize", calculateTableHeight);
});

onUnmounted(() => {
  // Remove window resize event listener to prevent memory leaks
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