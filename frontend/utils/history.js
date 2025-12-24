const History = {
  stack: [],

  push(route) {
    console.log("[History] push:", route);
    this.stack.push(route);
  },

  pop() {
    const route = this.stack.pop();
    console.log("[History] pop:", route);
    return route;
  },

  last() {
    return this.stack[this.stack.length - 1];
  },
};

export default History;
