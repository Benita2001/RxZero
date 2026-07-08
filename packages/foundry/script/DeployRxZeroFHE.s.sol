// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console} from "forge-std/Script.sol";
import {RxZeroFHE} from "../src/RxZeroFHE.sol";

contract DeployRxZeroFHE is Script {
    function run() external {
        vm.startBroadcast();

        RxZeroFHE rxZeroFHE = new RxZeroFHE(msg.sender);
        console.log("RxZeroFHE deployed at:", address(rxZeroFHE));
        console.log("doctor:", msg.sender);

        vm.stopBroadcast();
    }
}
