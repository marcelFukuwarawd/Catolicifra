cmake_minimum_required(VERSION 3.22)
project(catolicifra_whisper C CXX)

set(CMAKE_CXX_STANDARD 17)
set(WHISPER_DIR ${CMAKE_CURRENT_SOURCE_DIR}/whisper.cpp)

# ggml como bibliotecas dinâmicas + todas as variantes de CPU ARM (escolhida em tempo de execução)
set(BUILD_SHARED_LIBS ON CACHE BOOL "" FORCE)
set(GGML_BACKEND_DL ON CACHE BOOL "" FORCE)
set(GGML_CPU_ALL_VARIANTS ON CACHE BOOL "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE OFF CACHE BOOL "" FORCE)
set(GGML_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(GGML_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
add_subdirectory(${WHISPER_DIR}/ggml ggml)

add_library(catolicifra_whisper SHARED
    ${WHISPER_DIR}/src/whisper.cpp
    whisper_jni.cpp)
target_include_directories(catolicifra_whisper PRIVATE ${WHISPER_DIR}/include ${WHISPER_DIR}/src ${WHISPER_DIR}/ggml/include)
target_compile_definitions(catolicifra_whisper PRIVATE WHISPER_VERSION="1.8.5")
target_compile_options(catolicifra_whisper PRIVATE -O3 -ffunction-sections -fdata-sections)
target_link_options(catolicifra_whisper PRIVATE -Wl,--gc-sections)
find_library(LOG_LIB log)
target_link_libraries(catolicifra_whisper ggml ggml-base android ${LOG_LIB})
