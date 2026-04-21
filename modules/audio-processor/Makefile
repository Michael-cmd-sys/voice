RUST_DIR := rust
IOS_LIB_DIR := ios/libs/ios
ANDROID_JNI_DIR := android/src/main/jniLibs

.PHONY: build-ios build-android build-all clean

build-ios:
	cd $(RUST_DIR) && cargo build --target aarch64-apple-ios --release
	mkdir -p $(IOS_LIB_DIR)
	cp $(RUST_DIR)/target/aarch64-apple-ios/release/libprocessor.a $(IOS_LIB_DIR)/

build-android:
	cd $(RUST_DIR) && cargo ndk -t arm64-v8a -t x86_64 -o ../$(ANDROID_JNI_DIR) build --release

build-all: build-ios build-android

clean:
	cd $(RUST_DIR) && cargo clean
