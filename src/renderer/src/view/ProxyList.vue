<template>
  <div class="fixed-header">
    <el-row :gutter="20">
      <el-col :span="14"><h3>Proxy Manager</h3></el-col>
      <el-col :span="10">
        <p style="float:right;"></p>
      </el-col>
    </el-row>

    <el-row :gutter="20">
      <el-col :span="16">
        <el-form :model="queryParams" :inline="true">
          <el-form-item>
            <el-space wrap>
              <el-input v-model="queryParams.id" placeholder="Proxy ID" style="width: 80px" clearable />
              <el-input v-model="queryParams.ip" placeholder="IP" style="width: 100px" clearable />
              <el-select
                v-model="queryParams.checkStatus"
                placeholder="Status"
                style="width: 80px"
                clearable
              >
                <el-option
                  v-for="item in statusList"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
              <el-button type="primary" icon="Search" @click="handleQuery">Search</el-button>
              <el-button icon="Refresh" @click="resetQuery">Reset</el-button>
            </el-space>
          </el-form-item>
        </el-form>
      </el-col>
      <el-col :span="8">
        <div style="float:right;">
          <el-button type="primary" icon="Link" @click="batchTestProxy" round>Test Proxy</el-button>
          <el-button type="success" icon="Plus" @click="router.push('/newproxy')" round>Add Proxy</el-button>
          <el-dropdown style="padding-left: 10px">
            <el-button icon="MoreFilled" circle />
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="resetQuery">Refresh Page</el-dropdown-item>
                <el-dropdown-item @click="batchDel">Batch Delete</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-col>
    </el-row>
  </div>

  <el-table :data="tableData"
            style="width:100%"
            v-loading="loading"
            size="small"
            row-key="id"
            class="fixed-cont"
            stripe
            :height="tableHeight"
            ref="multipleTableRef"
            @selectionChange="handleSelectionChange"
            :default-sort="defaultSort"
            @sort-change="handleSortChange">
    
    <el-table-column type="selection" width="45" />
    
    <el-table-column fixed prop="id" align="center" label="ID" width="80" sortable="custom">
      <template #default="scope">
        <el-tag type="info" size="small">{{ scope.row.id }}</el-tag>
      </template>
    </el-table-column>
    
    <el-table-column prop="ip" label="Proxy Info" min-width="200" sortable="custom">
      <template #default="scope">
        <el-text size="small"> {{ scope.row.type }}://{{ scope.row.ip }}:{{ scope.row.port }}</el-text>
      </template>
    </el-table-column>
    
    <el-table-column prop="wids" align="center" label="Linked Envs" min-width="80">
      <template #default="scope">
        {{ scope.row.wids ? scope.row.wids.length : 0 }}
      </template>
    </el-table-column>

    <el-table-column prop="countryCN" label="Location" min-width="120" show-overflow-tooltip>
      <template #default="scope">
        {{ scope.row.countryCN }}
        {{ scope.row.location }}
      </template>
    </el-table-column>

    <el-table-column prop="checkData" label="Status" min-width="220">
      <template #default="scope">
        <el-progress
          :percentage="100"
          status="warning"
          :indeterminate="true"
          :duration="8"
          v-if="scope.row.checkStatus===100"
        />
        <template v-else-if="scope.row.checkStatus===0">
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

    <el-table-column prop="wids" align="center" label="Linked Env IDs" min-width="150" show-overflow-tooltip>
      <template #default="scope">
        {{ scope.row.wids ? scope.row.wids.join(',') : '' }}
      </template>
    </el-table-column>
    
    <el-table-column prop="account" label="Acct/Pwd" width="120">
      <template #default="scope">
        {{ scope.row.account }}
        {{ scope.row.password }}
      </template>
    </el-table-column>

    <el-table-column prop="createdAt" label="Created/Updated Time" min-width="180">
      <template #default="scope">
        {{ scope.row.createdAt }} <br />
        {{ scope.row.updatedAt }}
      </template>
    </el-table-column>

    <el-table-column fixed="right" align="center" label="Actions" min-width="120">
      <template #default="scope">
        <el-tooltip class="box-item" effect="dark" content="Test Proxy" placement="bottom-start">
          <el-button type="primary" @click="onOneCheck(scope.row)" icon="Link" size="small" :disabled="scope.row.checkStatus===100" circle />
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="Edit Proxy" placement="bottom-start">
          <el-button type="info" icon="Edit" size="small" @click="onEditProxy(scope.row)" circle />
        </el-tooltip>
        <el-tooltip class="box-item" effect="dark" content="Delete Proxy" placement="bottom">
          <el-button type="danger" icon="Delete" size="small" :disabled="scope.row.wids.length>0" @click="onDel(scope.row)" circle />
        </el-tooltip>
      </template>
    </el-table-column>
  </el-table>

  <div class="fixed-footer">
    <el-text size="small" type="info">Selected {{ids.length}}</el-text>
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
import { reactive, toRefs, ref, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { batchDelProxyApi, batchTestProxyApi, getProxyListApi, testProxyByIdApi } from '../utils/httpApi'
import { CircleCloseFilled, Odometer, SuccessFilled } from '@element-plus/icons-vue'
import { useWebSocketStore } from '../store'
import { ElMessage, ElMessageBox } from 'element-plus'

const router = useRouter()

const total = ref(0)
const tableData = ref([])
const loading = ref(true)
const ids = ref([])
const multipleTableRef = ref()

const wsStore = useWebSocketStore()

const data = reactive({
  form: {},
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    ip: null,
    op: '=',
    checkStatus: null,
    orderBy: 'id',
    desc: 'desc'
  },
  statusList: [
    { label: 'Untested', value: 0 },
    { label: 'Available', value: 1 },
    { label: 'Unavailable', value: -1 },
    { label: 'Testing', value: 100 }
  ],
  rules: {}
})
const { queryParams, statusList } = toRefs(data)

const onOneCheck = async (item) => {
  if (item.checkStatus === 100) {
    return
  }
  testProxyByIdApi({ id: item.id }).then(res => {
    item.checkStatus = 100
  }).catch(err => {
    item.checkStatus = -1
  })
}

const parseStatus = (json) => {
  try {
    if (json == null) return []
    if (Array.isArray(json)) return json
    if (typeof json === 'object') return [json]
    if (typeof json === 'string') {
      const parsed = JSON.parse(json)
      return Array.isArray(parsed) ? parsed : [parsed]
    }
    return [json]
  } catch (e) {
    return []
  }
}

const onEditProxy = (row) => {
  console.log('Opening edit page')
  router.push({
    path: '/editProxy',
    query: {
      id: row.id
    }
  })
}

const batchTestProxy = () => {
  if (ids.value.length > 0) {
    // Filter out proxies already in testing state
    const result = tableData.value.filter(row =>
      ids.value.includes(row.id) && row.checkStatus !== 100
    )
    let idsFilter = []
    result.forEach((row) => {
      idsFilter.push(row.id)
    })
    if (idsFilter.length > 0) {
      batchTestProxyApi({ ids: JSON.stringify(idsFilter) }).then(res => {
        result.forEach((row) => {
          row.checkStatus = 100
        })
      })
    }
    // Clear selection
    multipleTableRef.value.clearSelection()
  } else {
    ElMessage({
      showClose: true,
      message: 'Please select environment IDs to batch test proxies.',
      type: 'error'
    })
  }
}

const onDel = (row) => {
  if (row.wids.length > 0) {
    ElMessage({
      showClose: true,
      message: `Cannot delete: Proxy is linked to environment(s) ${row.wids}`,
      type: 'error'
    })
  } else {
    ElMessageBox.confirm(
      `Are you sure you want to delete proxy ${row.id}?`,
      'Confirm Deletion',
      {
        confirmButtonText: 'Confirm',
        cancelButtonText: 'Cancel',
        type: 'warning'
      }
    ).then(() => {
      batchDelProxyApi({ ids: JSON.stringify([row.id]) }).then(res => {
        getTableData()
        ElMessage({
          type: 'success',
          message: 'Deleted successfully'
        })
      })
    })
  }
}

const batchDel = () => {
  if (ids.value.length > 0) {
    // Filter out proxies that are currently linked
    const result = tableData.value.filter(row =>
      ids.value.includes(row.id) && row.wids.length === 0
    )
    let idsFilter = []
    result.forEach((row) => {
      idsFilter.push(row.id)
    })
    if (idsFilter.length > 0) {
      ElMessageBox.confirm(
        `Are you sure you want to delete proxies ${idsFilter}?`,
        'Confirm Deletion',
        {
          confirmButtonText: 'Confirm',
          cancelButtonText: 'Cancel',
          type: 'warning'
        }
      ).then(() => {
        batchDelProxyApi({ ids: JSON.stringify(idsFilter) }).then(res => {
          getTableData()
          ElMessage({
            type: 'success',
            message: 'Batch deleted proxies successfully'
          })
        })
      })
    }
    // Clear selection
    multipleTableRef.value.clearSelection()
  } else {
    ElMessage({
      showClose: true,
      message: 'Please select environment IDs to batch delete proxies.',
      type: 'error'
    })
  }
}

const defaultSort = ref({ prop: 'id', order: '' })

function handleSortChange(column, prop, order) {
  console.log('Sort triggered', column.prop, column.order)
  if (column.order == null) {
    queryParams.value.orderBy = 'id'
    queryParams.value.desc = 'desc'
  } else {
    queryParams.value.orderBy = column.prop
    if (column.order === 'descending') {
      queryParams.value.desc = 'desc'
    } else {
      queryParams.value.desc = 'asc'
    }
  }
  getTableData()
}

function getTableData() {
  getProxyListApi(queryParams.value).then(res => {
    loading.value = false
    tableData.value = res.data
    total.value = res.total
  })
}

function handleSelectionChange(selection) {
  console.log('Selection changed', selection.length)
  ids.value = selection.map(item => item.id)
}

function handleQuery() {
  queryParams.value.pageNum = 1
  getTableData()
}

function resetQuery() {
  queryParams.value.id = null
  queryParams.value.ip = null
  queryParams.value.checkStatus = null
  console.log('Reset triggered')
  handleQuery()
}

getTableData()

const handleSizeChange = (val) => {
  queryParams.value.pageSize = val
  queryParams.value.pageNum = 1
  getTableData()
}

const handleCurrentChange = (val) => {
  getTableData()
}

const tableHeight = ref(400)
const calculateTableHeight = () => {
  const header = document.querySelector('.fixed-header')
  const footer = document.querySelector('.fixed-footer')
  const windowHeight = window.innerHeight
  const headerHeight = header ? header.offsetHeight : 0
  const footerHeight = footer ? footer.offsetHeight : 0
  tableHeight.value = windowHeight - headerHeight - footerHeight - 20
}

const eventHandlers = {
  proxyPingResult: (res) => {
    console.log('PingResult data received:', res)
    const index = tableData.value.findIndex(row => row.id === res.id)
    console.log('WS callback index', index)
    if (index !== -1) {
      const data = tableData.value[index]
      tableData.value[index] = { ...data, ...res }
    }
  }
}

onMounted(() => {
  calculateTableHeight()
  window.addEventListener('resize', calculateTableHeight)
  Object.entries(eventHandlers).forEach(([eventType, handler]) => {
    wsStore.on(eventType, handler)
  })
})

onUnmounted(() => {
  window.removeEventListener('resize', calculateTableHeight)
  Object.entries(eventHandlers).forEach(([eventType, handler]) => {
    wsStore.off(eventType, handler)
  })
})
</script>

<style scoped>

</style>