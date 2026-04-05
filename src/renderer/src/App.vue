<template>

  <div id="app">
    <el-container>
      <el-aside width="150px">
        <el-menu :default-active="activeIndex"
                 class="menu-container"
                 background-color="Transparent"
                 @select="handleSelect">
          <el-menu-item index="1">
            <el-icon><ChromeFilled /></el-icon>
            <span style="font-weight: bold">Environments</span>
          </el-menu-item>
          
          <el-menu-item index="2">
            <el-icon><SwitchFilled /></el-icon>
            <span style="font-weight: bold">Proxies</span>
          </el-menu-item>
          
          <el-menu-item index="3">
            <el-icon><Platform /></el-icon>
            <span style="font-weight: bold">Window Sync</span>
          </el-menu-item>
          
          <el-menu-item index="4">
            <el-icon><Tools /></el-icon>
            <span style="font-weight: bold">Settings</span>
          </el-menu-item>

        </el-menu>
        <div class="fixed-div">
          <p>
            <el-text>
              Network Status
              <el-icon @click="getNet">
                <Refresh />
              </el-icon>
            </el-text>
          </p>
          <el-space direction="vertical" alignment="stretch">
            <el-text size="small" type="info" line-clamp="1">Country: {{ netInfo.country ?? "China" }}</el-text>
            <el-text size="small" type="info" line-clamp="1">City: {{ netInfo.city ?? "Failed" }}</el-text>
            <el-text size="small" type="info" line-clamp="1">IP: {{ netInfo.query ?? "Failed" }}</el-text>
          </el-space>
        </div>
      </el-aside>
      <el-container>

        <el-main style="padding: 0 10px 0 0">

          <div id="mybgdiy" class="vanta-background"></div>
          <router-view v-slot="{ Component, route }">
            <KeepAlive v-if="route.meta.keepAlive">
              <component :is="Component" :key="route.name" />
            </KeepAlive>
            <component :is="Component" v-else :key="route.name" />
          </router-view>
        </el-main>
      </el-container>
    </el-container>
  </div>

</template>
<script setup>
import { RouterView, useRouter } from "vue-router";

const router = useRouter();
const activeIndex = ref("1");
import { ref, onMounted, onBeforeUnmount } from "vue";
import { AestheticFluidBg } from "./utils/AestheticFluidBg.module.js";
import axios from "axios";


const netInfo = ref({});

// let colorbg = new AestheticFluidBg({
//   dom: "box",
//   colors: ["#ebebff","#ffcba8","#B0FDC3","#faffff","#e6e6e6","#adbeff"],
//   loop: true
// })

const getNet = () => {
  axios.get("http://ip-api.com/json").then(res => {
    console.log("Get local computer network info", res.data);
    netInfo.value = res.data;
  });
};

onMounted(() => {
  getNet();
  let colorbg = new AestheticFluidBg({
    dom: "mybgdiy",
    colors: ["#f5f8ff", "#f5f8ff", "#b8d7ff", "#66bdff", "#d6e5fd", "#d3e4ff"],
    loop: true
  });
});

// Route switching
const handleSelect = (index, indexPath) => {
  switch (index) {
    case "1":
      router.push("/");
      break;
    case "2":
      router.push("/proxy");
      break;
    case "3":
      router.push("/sync");
      break;
    case "4":
      router.push("/settings");
      break;
    default:
      break;
  }
};


</script>

<style scoped>
.menu-container {
  border: none;
}

.fixed-div {
  position: fixed; /* Fixed positioning */
  left: 0; /* Distance from left 0px */
  bottom: 0; /* Distance from bottom 0px */
  z-index: 9999; /* Ensure element is on top (optional) */
  padding: 30px; /* Add padding to avoid hugging the edge (optional) */

  max-width: 120px;


}

.vanta-background {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: -1; /* Ensure background is at the bottom layer */
}
</style>