<template>

  <div class="fixed-header">

    <el-row :gutter="20">
      <el-col :span="14"><h3>Environment Manager</h3></el-col>
      <el-col :span="10">
        <p style="float:right;">
          <el-button type="warning" icon="Download" @click="opLocalDig">Import Directory
          </el-button>
          <el-button type="primary" icon="Plus" @click="onUpdateWin('new',0)">New Environment
          </el-button>
          <el-button type="danger" icon="Crop" @click="batchCreate">Batch Create
          </el-button>
        </p>

      </el-col>
    </el-row>

    <el-row :gutter="20">
      <el-col :span="16">
        <el-form :model="queryParams" :inline="true" ref="queryRef">
          <el-form-item>
            <el-space wrap>
              <el-select
                v-model="queryParams.column"
                placeholder="Condition"
                style="width: 100px"
                @change="onQuery1"
                clearable
              >
                <el-option
                  v-for="item in selectParam.column"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
              <el-select
                :disabled="queryParams.column===null||queryParams.column===''"
                v-model="queryParams.op"
                placeholder="Operation"
                @change="onQuery2"
                style="width: 100px"
                clearable
              >
                <el-option
                  v-for="item in selectParam.opArr"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>

              <el-input v-if="selectParam.isInput" v-model="queryParams.val" style="width: 100px" placeholder="Is Empty"
                        clearable
                        :disabled="queryParams.op===null||queryParams.op===''" />
              <el-select
                v-else
                :disabled="queryParams.op===null||queryParams.op===''"
                v-model="queryParams.val"
                placeholder="Please Select"
                style="width: 100px"
                clearable
              >
                <el-option
                  v-for="item in selectParam.valArr"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                >
                  <div v-if="item.color" class="flex items-center">
                    <el-tag :color="item.color" style="margin-right: 8px" size="small" />
                    <span :style="{ color: item.color }">{{ item.label }}</span>
                  </div>
                  <span v-else>{{ item.label }}</span>
                </el-option>
              </el-select>
              <el-button type="primary" icon="Search" @click="handleQuery" :disabled="!queryParams.op||checkedOpen">
                Search
              </el-button>
              <el-button icon="Refresh" @click="resetQuery">Reset</el-button>

            </el-space>
          </el-form-item>

        </el-form>
      </el-col>
      <el-col :span="8">
        <div style="float:right;">
          <el-space>
            <el-checkbox label="Opened" v-model="checkedOpen" @change="getOpenList" />
            <el-button type="success" icon="SuccessFilled" @click="batchOpenWin" round>Open</el-button>
            <el-button type="danger" icon="CircleCloseFilled" @click="batchCloseWin" round>Close</el-button>
            <el-dropdown>
              <el-button icon="MoreFilled" circle />
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item @click="getOpenList">Refresh Page</el-dropdown-item>
                  <el-dropdown-item @click="onOpenBindProxy">Proxy Config</el-dropdown-item>
                  <el-dropdown-item @click="onBatchTagBtn">Batch Tags</el-dropdown-item>
                  <el-dropdown-item @click="onBatchRemark">Batch Remarks</el-dropdown-item>
                  <el-dropdown-item @click="batchDelWin">Batch Delete</el-dropdown-item>
                  <el-dropdown-item @click="onBatchClearProxy('select')">Batch Bind Proxy</el-dropdown-item>
                  <el-dropdown-item @click="onBatchClearProxy('all')">Unbind All Proxies</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </el-space>

        </div>
      </el-col>
    </el-row>
  </div>


  <el-table :data="tableData"
            style="width:100%"
            v-loading="loading"
            size="small"
            row-key="id"
            :height="tableHeight"
            class="fixed-cont"
            @selectionChange="handleSelectionChange"
            :default-sort="defaultSort"
            @sort-change="handleSortChange" stripe>
    <el-table-column type="selection" width="45" />
    <el-table-column fixed prop="id" align="left" label="ID/Environment" min-width="90"
                     sortable="custom">
      <template #default="scope">
        <el-tag type="primary" size="small">{{ scope.row.id }}</el-tag>
        <br>
        <el-text type="info" size="small">{{ scope.row.profile }}</el-text>
      </template>
    </el-table-column>
    <el-table-column prop="id" align="left" label="Name/Group" min-width="90">
      <template #default="scope">
        <el-text size="small">{{ scope.row.name }}</el-text>
        <br>
        <el-space>
          <ColorTag
            v-if="scope.row.groupName"
            :color="scope.row.groupColor"
            round
            size="small"
            type="light"
          >{{ scope.row.groupName }}
          </ColorTag>
          <el-icon :size="10" @click="onEditGroupBtn(scope.row)">
            <Edit />
          </el-icon>
        </el-space>

      </template>
    </el-table-column>

    <el-table-column prop="proxyId" label="Proxy Info" min-width="130"
                     sortable="custom">
      <template #default="scope">
        {{ scope.row.ip }}<br />
        <el-space wrap>
          {{ scope.row.countryCN }}
          <template v-if="scope.row.checkStatus">

            <el-icon color="#E6A23C" class="is-loading" v-if="scope.row.checkStatus===100">
              <Loading />
            </el-icon>
            <el-tag v-else :type="scope.row.checkStatus===0?
          'info':scope.row.checkStatus===1?'success':'danger'" size="small" effect="plain" round>
              {{ scope.row.checkStatus === 0 ?
              "Untested" : scope.row.checkStatus === 1 ? "Available" : "Unavailable" }}
            </el-tag>
          </template>
          <el-icon :size="10" @click="onEditProxyBtn(scope.row)">
            <Edit />
          </el-icon>
        </el-space>
      </template>
    </el-table-column>
    <el-table-column prop="tags" label="Tags" min-width="180" show-overflow-tooltip>
      <template #default="scope">
        <el-space wrap>
          <ColorTag v-for="item in scope.row.tags"
                    :key="item.id"
                    :color="item.color"
                    round
                    size="small"
                    type="light"
          >{{ item.name }}
          </ColorTag>
          <el-icon :size="10" @click="onEditTagBtn(scope.row)">
            <Edit />
          </el-icon>
          </el-space>
      </template>
    </el-table-column>
    <el-table-column prop="remark" label="Remark" min-width="150">
      <template #default="scope">
        <el-space>
          <el-text size="small" line-clamp="2">{{ scope.row.remark }}</el-text>
          <el-icon :size="10" @click="onEditRemarkBtn(scope.row)">
            <Edit />
          </el-icon>
        </el-space>
      </template>

    </el-table-column>
    <el-table-column prop="openedAt" label="Last Opened" min-width="120" sortable="custom" />
    <el-table-column prop="closedAt" label="Last Closed" min-width="120" sortable="custom" />

    <el-table-column prop="createdAt" label="Created/Updated Time" min-width="150">
      <template #default="scope">
        {{ scope.row.createdAt }} <br />
        {{ scope.row.updatedAt }}
      </template>
    </el-table-column>

    <el-table-column fixed="right" align="center" label="Action" min-width="150">
      <template #default="scope">
        <el-space>
          <el-button type="primary" v-if="scope.row.status===0" @click="openWin([scope.row.id])">Open</el-button>
          <el-button type="warning" v-else-if="scope.row.status===-1" @click="resetWin(scope.row)">Error</el-button>
          <el-button type="danger" v-else-if="scope.row.status===1" @click="closeWin([scope.row.id])">Close</el-button>
          <el-button type="success" v-else-if="scope.row.status===100" loading>Opening</el-button>
          <el-button type="info" v-else @click="resetWin(scope.row)">Unknown</el-button>

          <el-dropdown>
            <el-button :icon="Menu" circle />
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item :icon="Edit" @click="onUpdateWin('edit',scope.row.id)"
                                  :disabled="scope.row.status!==0">Edit Info
                </el-dropdown-item>
                <el-dropdown-item :icon="Link" :disabled="scope.row.checkStatus===null||scope.row.proxyId===null"
                                  @click="onCheckProxy(scope.row)">Test Proxy
                </el-dropdown-item>
                <el-dropdown-item :icon="Delete" @click="onDelWin([scope.row.id])">Delete Environment</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </el-space>
      </template>
    </el-table-column>
  </el-table>

  <el-dialog v-model="dialogEditTag" :title="formTag.title" width="300px" draggable>
    <el-space direction="vertical" alignment="stretch" style="width: 98%">
      <el-select :multiple="!formTag.batch" v-model="formTag.tids" placeholder="Select Tags" :clearable="formTag.batch">
        <el-option
          v-for="item in formTag.data"
          :key="item.id"
          :label="item.name"
          :value="item.id"
        />
      </el-select>


      <el-space v-if="formTag.batch">
        Tag Operation
        <el-radio-group v-model="formTag.op" style="width: 90%">
          <el-radio-button label="Append" value="append" />
          <el-radio-button label="Delete" value="delete" />
        </el-radio-group>
      </el-space>
      <el-space v-else>
        <el-input type="text" placeholder="Create New Tag" v-model="formTag.addName" />
        <el-color-picker v-model="formTag.color" />
        <el-button type="success" @click="onAddTag">Create</el-button>
      </el-space>
    </el-space>


    <template #footer>
      <div class="dialog-footer">
        <el-button type="primary" @click="onSaveWinTag">Save</el-button>
        <el-button type="info" @click="dialogEditTag=false">Cancel</el-button>
      </div>
    </template>
  </el-dialog>


  <el-dialog v-model="dialogEditProxy" :title="formProxy.title" width="360px" draggable>


    <el-select v-model="formProxy.proxyId" placeholder="Select Proxy" clearable>

      <template #label="{ label, value,len }">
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
        v-for="item in formProxy.data"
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

    <template #footer>
      <div class="dialog-footer">
        <el-button type="primary" @click="onSaveProxy">Save</el-button>
        <el-button type="info" @click="dialogEditProxy=false">Cancel</el-button>
      </div>
    </template>
  </el-dialog>


  <el-dialog v-model="dialogEditGroup" :title="formGroup.title" width="300px" draggable>
    <el-space direction="vertical" alignment="stretch">
      <el-select v-model="formGroup.groupId" placeholder="Select Group" clearable>
        <el-option
          v-for="item in formGroup.data"
          :key="item.id"
          :label="item.name"
          :value="item.id"
        />
      </el-select>
      <el-space>
        <el-input type="text" placeholder="Create Group" v-model="formGroup.addName" />
        <el-color-picker v-model="formGroup.color" />
        <el-button type="danger" @click="onAddGroup">Create</el-button>
      </el-space>
    </el-space>
    <template #footer>
      <div class="dialog-footer">
        <el-button type="primary" @click="onSaveWinGroup">
          Save
        </el-button>
        <el-button type="info" @click="dialogEditGroup=false">Cancel</el-button>
      </div>
    </template>
  </el-dialog>

  <el-dialog v-model="dialogEditRemark" :title="formRemark.title" width="300px" draggable>
    <el-input type="textarea"
              show-word-limit
              maxlength="120"
              rows="5"
              v-model="formRemark.remark"
              clearable></el-input>

    <div v-if="formRemark.batch"><p></p>
      <el-space> Remark Operation
        <el-radio-group v-model="formRemark.op" style="width: 90%">
          <el-radio-button label="Append" value="append" />
          <el-radio-button label="Overwrite" value="update" />
        </el-radio-group>
      </el-space>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <el-button type="primary" @click="onSaveWinRemark">Save</el-button>
        <el-button type="info" @click="dialogEditRemark=false">Cancel</el-button>
      </div>
    </template>
  </el-dialog>

  <el-dialog v-model="autoProxy.open" title="Auto Config Environment Proxy" width="220px" draggable>
    <el-space direction="vertical" alignment="center">
      <el-text type="info">Set the number of environments bound per proxy</el-text>
      <el-input-number v-model="autoProxy.num" :min="1" :max="20" />
      <el-text type="danger" size="small">One proxy binds to {{ autoProxy.num }} environments</el-text>
    </el-space>

    <template #footer>
      <div class="dialog-footer">
        <el-button type="primary" @click="saveAutoProxy">Save</el-button>
        <el-button type="info" @click="autoProxy.open=false">Cancel</el-button>
      </div>
    </template>
  </el-dialog>


  <el-dialog
    v-model="localInPut"
    title="Import from Directory: Please select ADS directory location"
  >
    <el-row :gutter="20">
      <el-col :span="18">
        <el-input
          v-model="adsPath"
          disabled
          placeholder="Not set. Path cannot contain Chinese."
        >
          <template #prepend><span style="width: 100px">Select ADS Directory</span></template>
        </el-input>
      </el-col>
      <el-col :span="6">
        <el-button @click="openDirectory">Select Directory</el-button>
      </el-col>
    </el-row>
    <br />
    <el-text size="small" type="info">Migration Guide:</el-text>
    <br />
    <el-text size="small" type="info">1. Manually create cache directory D:/bycache/chrome_data, set Cache Directory to D:/bycache in settings</el-text>
    <br />
    <el-text size="small" type="info">2. Copy the ADS cache directory to the chrome_data directory</el-text>
    <br />
    <el-text size="small" type="info">3. Select import directory D:/bycache/chrome_data</el-text>
    <br />
    <el-text size="small" type="danger">Asynchronous import after submission, please wait 10 seconds and refresh</el-text>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="localInPut = false">Close</el-button>
        <el-button type="primary" :disabled="adsPath.length===0" @click="adsInPut">
          Confirm
        </el-button>
      </div>
    </template>
  </el-dialog>


  <div class="fixed-footer">
    <el-text size="small" type="info">Selected {{ ids.length }}</el-text>
    <el-pagination
      style="float:right;"
      v-model:current-page="queryParams.pageNum"
      v-model:page-size="queryParams.pageSize"
      :page-sizes="[10, 20, 30, 50]"
      size="small"
      layout="total,sizes, prev, pager, next"
      :total="total"
      @size-change="handleSizeChange"
      @current-change="handleCurrentChange"
    />
  </div>


</template>
<script setup>
import { reactive, toRefs, ref, onMounted, computed, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import {
  addGroupApi,
  addTagApi, adsInputApi,
  autoBingProxyApi, batchClearProxyApi,
  batchCloseWinApi, batchCreateWinApi,
  batchDelWinApi,
  batchOpenWinApi,
  batchOpRemarkApi,
  batchOpTagApi,
  bingTagApi,
  getGroupListApi,
  getProxyListApi,
  getTagListApi,
  getWindowListApi,
  openWinListApi,
  resetWinApi,
  testProxyByIdApi, updateConfigApi,
  updateWindowApi
} from "../utils/httpApi";
import { Edit, Operation, Link, Menu, Delete } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox, ElNotification } from "element-plus";
import { h } from "vue";
import { useWebSocketStore } from "../store";

const router = useRouter();
const localInPut = ref(false);
const adsPath = ref("");
const total = ref(0);
const tableData = ref([]);
const loading = ref(true);
const ids = ref([]);
const single = ref(true);
const multiple = ref(true);
const checkedOpen = ref(false);

const dialogEditTag = ref(false);
const dialogEditProxy = ref(false);

const dialogEditGroup = ref(false);

const dialogEditRemark = ref(false);

const wsStore = useWebSocketStore();


const data = reactive({
  form: {},
  autoProxy: {
    open: false,
    num: 1
  },
  formTag: {
    batch: false, // Batch operation
    op: "append", // Batch operation
    title: "",
    id: null,
    color: "#d583f1",
    tids: [],
    addName: "",
    data: []
  },

  formProxy: {
    title: "",
    id: null,
    proxyId: null,
    data: []
  },
  formGroup: {
    title: "",
    id: null,
    groupId: null,
    color: "#c1e4ff",
    addName: "",
    data: []
  },
  formRemark: {
    batch: false,  // Batch operation
    title: "",
    id: null,
    op: "append",
    remark: null
  },

  queryParams: {
    pageNum: 1,
    pageSize: 10,
    column: "",
    op: "",
    val: "",
    orderBy: "id",
    desc: "desc"
  },


  selectParam: {
    opArr: [], //
    valArr: [],
    isInput: false,
    column: [
      {
        label: "ID",
        value: "id"
      },
      {
        label: "Environment",
        value: "profile"
      },
      {
        label: "Name",
        value: "name"
      },
      {
        label: "Tag",
        value: "tagId"
      },
      {
        label: "Remark",
        value: "remark"
      },
      {
        label: "Status",
        value: "status"
      },
      {
        label: "Group",
        value: "groupId"
      },
      {
        label: "Proxy ID",
        value: "proxyId"
      }
    ],
    eq: [
      {
        label: "Equals",
        value: "="
      },
      {
        label: "Not Equals",
        value: "!="
      }
    ],
    like: [
      {
        label: "Contains",
        value: "="
      },
      {
        label: "Not Contains",
        value: "!="
      }
    ],
    status: [
      {
        label: "Opened",
        value: "1"
      },
      {
        label: "Not Opened",
        value: "0"
      }, {
        label: "Error",
        value: "-1"
      }
    ]
  }
  ,
  rules: {}
});
const { queryParams, selectParam, formTag, formProxy, formGroup, formRemark, autoProxy } = toRefs(data);

const onQuery1 = () => {
  if (queryParams.value.column && queryParams.value.column !== "") {
    selectParam.value.isInput = true;
    selectParam.value.opArr = selectParam.value.eq;

    queryParams.value.val="";
    // Select operation
    if (queryParams.value.column === "status" ||
      queryParams.value.column === "tagId" ||
      queryParams.value.column === "groupId") {
      selectParam.value.isInput = false;

      if (queryParams.value.column === "status") {
        selectParam.value.valArr = selectParam.value.status;
      } else if (queryParams.value.column === "tagId") {
        getTagListApi().then(res => {
          let data = [];
          for (const datum of res.data) {
            data.push({ label: datum.name, value: datum.id, color: datum.color });
          }
          selectParam.value.valArr = data;
        });
      } else if (queryParams.value.column === "groupId") {
        getGroupListApi().then(res => {
          let data = [];

          for (const datum of res.data) {
            data.push({ label: datum.name, value: datum.id });
          }
          selectParam.value.valArr = data;
        });
      }
    } else if (queryParams.value.column === "id" ||
      queryParams.value.column === "proxyId") {

    } else {
      selectParam.value.opArr = selectParam.value.like;
    }
    // Default operation
    queryParams.value.op=selectParam.value.opArr[0].value;
  } else {
    queryParams.value.column = "";
    queryParams.value.op = "";
    selectParam.value.opArr = [];
  }
};

const onQuery2 = () => {
  if (!queryParams.value.op || queryParams.value.op === "") {
    queryParams.value.op = "";
    queryParams.value.val = "";
    selectParam.value.valArr = [];
  }
};


const onAddTag = () => {
  if (formTag.value.addName && formTag.value.addName !== "") {
    addTagApi({ name: formTag.value.addName, color: formTag.value.color }).then(res => {
      formTag.value.tids.push(res.data.id);
      formTag.value.data.push(res.data);
      formTag.value.addName = "";
      formTag.value.color = "#d583f1";
    });
  } else {
    ElMessage({
      showClose: true,
      message: "New tag name cannot be empty",
      type: "warning"
    });
  }
};
const onAddGroup = () => {
  if (formGroup.value.addName && formGroup.value.addName !== "") {
    addGroupApi({ name: formGroup.value.addName, color: formGroup.value.color }).then(res => {
      formGroup.value.data.push(res.data);
      formGroup.value.addName = "";
      formGroup.value.color = "#cfd2ff";
      formGroup.value.groupId = res.data.id;
    });
  } else {
    ElMessage({
      showClose: true,
      message: "New group name cannot be empty",
      type: "warning"
    });
  }
};

const onSaveWinTag = () => {
  if (formTag.value.batch) {
    if (formTag.value.tids) {
      batchOpTagApi({ op: formTag.value.op, ids: ids.value, tid: formTag.value.tids }).then(res => {
        dialogEditTag.value = false;
        formTag.value.batch = false;
        if (!checkedOpen.value) {
          getTableData(queryParams.value);
        } else {
          getOpenList();
        }

      }).catch(err => {
        ElMessage({
          showClose: true,
          message: err.message,
          type: "error"
        });
      });


    } else {
      ElMessage({
        showClose: true,
        message: "Select at least one item",
        type: "warning"
      });
    }
  } else {
    if (formTag.value.id && formTag.value.tids) {
      bingTagApi({ id: formTag.value.id, data: formTag.value.tids }).then(res => {
        if (!checkedOpen.value) {
          getTableData(queryParams.value);
        } else {
          getOpenList();
        }
        dialogEditTag.value = false;
      });
    }
  }


};

const onSaveWinGroup = () => {
  if (formGroup.value.id) {
    updateWindowApi({
      id: formGroup.value.id,
      data: { groupId: formGroup.value.groupId ? formGroup.value.groupId : null }
    }).then(res => {
      if (!checkedOpen.value) {
        getTableData(queryParams.value);
      } else {
        getOpenList();
      }
      dialogEditGroup.value = false;
    });
  } else {
    ElMessage({
      showClose: true,
      message: "Cannot be empty",
      type: "warning"
    });
  }
};

const onSaveWinRemark = () => {
// Batch operation
  if (formRemark.value.batch) {
    if (formRemark.value.op === "append" && (formRemark.value.remark.length < 1)) {
      ElMessage({
        showClose: true,
        message: "Append input cannot be empty",
        type: "warning"
      });
      return;
    }
    batchOpRemarkApi({ op: formRemark.value.op, remark: formRemark.value.remark, ids: ids.value }).then(res => {
      dialogEditRemark.value = false;
      if (!checkedOpen.value) {
        getTableData(queryParams.value);
      } else {
        getOpenList();
      }
    });

  } else {
    if (formRemark.value.id) {
      updateWindowApi({
        id: formRemark.value.id,
        data: { remark: formRemark.value.remark }
      }).then(res => {
        console.log("AAAAAA", checkedOpen.value);
        if (!checkedOpen.value) {
          console.log("getTableData");
          getTableData(queryParams.value);
        } else {
          console.log("getOpenList");
          getOpenList();
        }
        dialogEditRemark.value = false;
      });
    }
  }
};

// Convert string to index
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

const onSaveProxy = () => {
  if (formProxy.value.id) {
    const pid = formProxy.value.proxyId ? formProxy.value.proxyId : null;

    updateWindowApi({
      id: formProxy.value.id,
      data: { proxyId: pid }
    }).then(res => {
      if (!checkedOpen.value) {
        getTableData(queryParams.value);
      } else {
        getOpenList();
      }
      dialogEditProxy.value = false;
    });
  } else {
    ElMessage({
      showClose: true,
      message: "Proxy option cannot be empty",
      type: "warning"
    });
  }
};

const onEditProxyBtn = (row) => {
  getProxyListApi().then(res => {
    formProxy.value.title = `Edit Environment ID ${row.id} Proxy`;
    formProxy.value.id = row.id;
    formProxy.value.proxyId = row.proxyId;
    res.data.sort((a, b) => a.wids.length - b.wids.length);
    formProxy.value.data = res.data;
    dialogEditProxy.value = true;
  }).catch(err => {
    ElMessage({
      showClose: true,
      message: "Failed to get proxy data: " + err.message,
      type: "error"
    });
  });
};

const onEditTagBtn = (row) => {
  getTagListApi().then(res => {
    formTag.value.batch = false;
    formTag.value.op = "append";
    formTag.value.title = `Edit Environment ID ${row.id} Tags`;
    formTag.value.id = row.id;
    formTag.value.tids = [];
    if (row.tags && row.tags.length > 0) {
      formTag.value.tids = row.tags.map(item => item.id);
    }
    formTag.value.data = res.data;
    dialogEditTag.value = true;
  }).catch(err => {
    ElMessage({
      showClose: true,
      message: "Failed to get tag data: " + err.message,
      type: "error"
    });
  });
};
const onBatchTagBtn = () => {
  if (ids.value.length < 1) {
    ElMessage({
      showClose: true,
      message: "To batch edit tags, please select environment IDs",
      type: "error"
    });
    return;
  }

  getTagListApi().then(res => {
    formTag.value.title = `Batch Add/Delete Tags`;
    formTag.value.batch = true;
    formTag.value.tids = null;
    formTag.value.op = "append";
    formTag.value.data = res.data;
    dialogEditTag.value = true;
  }).catch(err => {
    ElMessage({
      showClose: true,
      message: "Failed to get tag data: " + err.message,
      type: "error"
    });
  });
};


const onEditGroupBtn = (row) => {
  getGroupListApi().then(res => {
    formGroup.value.title = `Edit Environment ID ${row.id} Group`;
    formGroup.value.id = row.id;
    formGroup.value.groupId=null;
    if(row.groupId!==null&&row.groupId!==undefined){
      formGroup.value.groupId = Number(row.groupId);
    }
    formGroup.value.data = res.data;
    dialogEditGroup.value = true;
  }).catch(err => {
    ElMessage({
      showClose: true,
      message: "Failed to get group data: " + err.message,
      type: "error"
    });
  });
};


const onEditRemarkBtn = (row) => {
  formRemark.value.title = `Edit Environment ID ${row.id} Remark`;
  formRemark.value.id = row.id;
  formRemark.value.batch = false;
  formRemark.value.remark = row.remark;
  dialogEditRemark.value = true;
};


const onBatchRemark = () => {
  if (ids.value.length < 1) {
    ElMessage({
      showClose: true,
      message: "To batch edit remarks, please select environment IDs",
      type: "error"
    });
  } else {
    formRemark.value.title = `Batch Edit Remarks`;
    formRemark.value.remark = "";
    formRemark.value.op = "append";
    formRemark.value.batch = true;
    dialogEditRemark.value = true;
  }
};


const onOpenBindProxy = () => {
  if (tableData.value.length < 1) {
    return;
  }
  autoProxy.value.num = 1;
  autoProxy.value.open = true;
};

const saveAutoProxy = () => {
  autoBingProxyApi({ num: autoProxy.value.num }).then(res => {
    ElMessage({
      showClose: true,
      message: "Auto proxy config successful",
      type: "success"
    });
    autoProxy.value.open = false;
    if (checkedOpen.value) {
      getTableData(queryParams.value);
    } else {
      getOpenList();
    }
  });
};

const onBatchClearProxy = (type) => {
  let title = "Unbind IP Proxy";
  let desc = "One-click unbind IP proxy info for all environments";
  let data = null;
  if (type === "select") {
    if (ids.value.length < 1) {
      ElMessage({
        showClose: true,
        message: "To batch unbind IP proxies, please select environment IDs",
        type: "error"
      });
      return;
    }
    data = ids.value;
    desc = `Unbind IP proxy info for selected environment IDs: ids=${data}`;
  }

  ElMessageBox.confirm(
    desc,
    title,
    {
      confirmButtonText: "Confirm",
      cancelButtonText: "Cancel",
      type: "warning"
    }
  ).then(() => {
    batchClearProxyApi({ data: data }).then(res => {
      ElMessage({
        type: "success",
        message: "Unbind proxy info successful"
      });
      getTableData(queryParams.value);
    });
  }).catch(() => {
    ElMessage({
      type: "info",
      message: "Operation cancelled"
    });
  });

};

const defaultSort = ref({ prop: "id", order: "" });

/** Sort trigger event */
function handleSortChange(column, prop, order) {
  if (checkedOpen.value) {
    return;
  }
  if (column.order == null) {
    queryParams.value.orderBy = "id";
    queryParams.value.desc = "desc";
  } else {

    queryParams.value.orderBy = column.prop;
    if (column.order === "descending") {
      queryParams.value.desc = "desc";
    } else {
      queryParams.value.desc = "asc";
    }
  }
  getTableData(queryParams.value);
}

function getTableData(query) {
  let data = { ...query };
  if (data.column !== "" && data.op !== "") {
    data[data.column] = data.val;
  }
  delete data.val;
  delete data.column;
  getWindowListApi(data).then(res => {
    loading.value = false;
    tableData.value = res.data;
    total.value = res.total;
  });
}

// Checkbox select data
function handleSelectionChange(selection) {
  console.log("Checkbox selected data length", selection.length);
  ids.value = selection.map(item => item.id);
  single.value = selection.length != 1;
  multiple.value = !selection.length;
}

function batchCloseWin() {
  if (ids.value.length < 1) {
    ElMessage({
      showClose: true,
      message: "To batch close, please select environment IDs",
      type: "error"
    });
    return;
  }
  closeWin(ids.value);
}

function resetWin(row) {
  resetWinApi({ id: row.id }).then(res => {
    row.status = 0;
  });
}

function closeWin(ids) {
  batchCloseWinApi({ ids: ids }).then(res => {
  });
}

function batchOpenWin() {
  if (ids.value.length < 1) {
    ElMessage({
      showClose: true,
      message: "To batch open, please select environment IDs",
      type: "error"
    });
    return;
  }
  openWin(ids.value);
}


function getOpenList() {
  if (checkedOpen.value) {
    openWinListApi().then(res => {
      tableData.value = res.data;
      total.value = res.total;
    });
  } else {
    getTableData(queryParams.value);
  }

}

function openWin(ids) {

  const result = tableData.value.filter(row =>
    ids.includes(row.id) && (row.status === 0)
  );
  if (result.length === 0) {
    return;
  }

  let data = [];
  result.forEach((row) => {
    data.push(row.id);
    row.status = 100;
  });
  batchOpenWinApi({ ids: data }).then(res => {

  });

}


function batchDelWin() {
  if (ids.value.length < 1) {
    ElMessage({
      showClose: true,
      message: "To batch delete, please select environment IDs",
      type: "error"
    });
    return;
  }
  onDelWin(ids.value);

}

const onUpdateWin = (type, id) => {
  router.push({
    path: "/editWin",
    query: { type: type, id: id, total: total.value }
  });
};

const opLocalDig = () => {
  adsPath.value = "";
  localInPut.value = true;
};

const openDirectory = async () => {
  //'openFile', 'openDirectory', 'multiSelections'
  const path = await window.electronAPI.invoke("common-choose-path", "openDirectory");
  if (path) {
    adsPath.value = path;
  } else {
    ElMessage({
      showClose: true,
      message: `Directory selection cancelled`,
      type: "error"
    });

  }
};

const adsInPut = () => {
  if (adsPath.value.length < 1) {
    ElMessage({
      type: "info",
      message: "Selected directory cannot be empty"
    });
    return;
  }
  console.log("Selected directory", adsPath.value);
  localInPut.value = false;
  adsInputApi({ dirPath: adsPath.value }).then(res => {
    console.log(res.data);
  });


};

const batchCreate = () => {
  ElMessageBox.prompt("Please enter the number of environments to create", "Batch Create Environments", {
    confirmButtonText: "Confirm",
    cancelButtonText: "Cancel",
    inputType: "number",
    inputValue: 1,
    inputPattern: /^[1-9]\d*$/,
    inputErrorMessage: "Must be an integer greater than 0"
  }).then(({ value }) => {
    batchCreateWinApi({ num: Number(value) }).then(res => {
      resetQuery();
      ElMessage({
        type: "success",
        message: "Batch environment creation successful"
      });
    });
  }).catch(() => {
    ElMessage({
      type: "info",
      message: "Creation cancelled"
    });
  });
};

function onDelWin(ids) {
  const result = tableData.value.filter(row =>
    ids.includes(row.id) && (row.status === 1 || row.status === 100)
  );
  if (result.length > 0) {
    ElMessage({
      type: "error",
      message: `Please stop environments before deleting`
    });
    return;
  }


  const msg = `Environment IDs [${ids}]`;
  const msg1 = h("p", null, [
    h("p", { style: "color:#000000;font-weight: bold;" }, msg),
    h("p", null, "Deleting the environment will not delete the cache folder, it needs to be deleted manually in the system."),
    h("span", null, "Please enter "),
    h("span", { style: "color: red; font-weight: bold;" }, "确认删除"),
    h("span", null, " to verify")
  ]);

  ElMessageBox.prompt(msg1, "Delete Environment Warning", {
    confirmButtonText: "Confirm",
    cancelButtonText: "Cancel",
    inputPattern: /^确认删除$/,
    inputErrorMessage: "Verification failed"
  }).then(() => {
    batchDelWinApi({ ids: JSON.stringify(ids) }).then(res => {
      resetQuery();
      ElMessage({
        type: "success",
        message: "Environment deleted successfully"
      });
    });
  }).catch(() => {
    ElMessage({
      type: "info",
      message: "Deletion cancelled"
    });
  });
}


/** Search button operation */
function handleQuery() {
  queryParams.value.pageNum = 1;
  getTableData(queryParams.value);
}

/** Reset button operation */
function resetQuery() {
  queryParams.value.column = "";
  queryParams.value.op = "";
  queryParams.value.val = "";
  console.log("Reset button triggered");
  handleQuery();
}

// Change page size
const handleSizeChange = (val) => {
  if (checkedOpen.value) {
    return;
  }
  queryParams.value.pageSize = val;
  queryParams.value.pageNum = 1;
  getTableData(queryParams.value);
};
// Pagination
const handleCurrentChange = (val) => {
  if (checkedOpen.value) {
    return;
  }
  getTableData(queryParams.value);
};
const onCheckProxy = (row) => {

  if (row.checkStatus === 100) {
    return;
  }

  testProxyByIdApi({ id: row.proxyId }).then(res => {
    // Filter matching proxies
    for (let i = 0; i < tableData.value.length; i++) {
      const d = tableData.value[i];
      if (d.proxyId && d.proxyId === row.proxyId) {
        d.checkStatus = 100;
      }
    }
  }).catch(err => {
    row.checkStatus = -1;
  });

};
// Define WS event mapping
const eventHandlers = {

  proxyPingResult: (res) => {
    // Filter matching proxies
    const backId = res.id;
    delete res.id;
    for (let i = 0; i < tableData.value.length; i++) {
      const d = tableData.value[i];
      if (d.proxyId && d.proxyId === backId) {
        tableData.value[i] = { ...d, ...res };
      }
    }
  },
  windowOpenResult: (res) => {

    if (res.code === 200) {
      console.log("Listen WS callback", res);
      const index = tableData.value.findIndex((row) => row.id === res.id);
      if (index !== -1) {
        tableData.value[index].status = res.status;
      }
    } else {
      ElNotification({
        title: "Failed to open environment",
        message: res.msg,
        type: "error"
      });
    }

  },
  windowCloseResult: (res) => {
    console.log("windowCloseResult", res);
    if (res.code === 200) {
      const index = tableData.value.findIndex((row) => row.id === res.id);
      if (index !== -1) {
        tableData.value[index].status = res.status;
      }
    } else {
      ElNotification({
        title: "Failed to close environment",
        message: res.msg,
        type: "error"
      });
    }
  }
};

// Auto-adapt height code
const tableHeight = ref(400);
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
  Object.entries(eventHandlers).forEach(([eventType, handler]) => {
    wsStore.on(eventType, handler);
  });
  getTableData(queryParams.value);
});

onUnmounted(() => {
  // Remove window resize event listener to prevent memory leaks
  window.removeEventListener("resize", calculateTableHeight);
  Object.entries(eventHandlers).forEach(([eventType, handler]) => {
    wsStore.off(eventType, handler);
  });
});

</script>
<style scoped>

</style>